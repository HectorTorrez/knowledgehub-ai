import { HttpException, HttpStatus } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AnswersService } from '../answers/answers.service.js';
import { ApiKeyGuard } from '../api-keys/api-key.guard.js';
import { ApiKeysService } from '../api-keys/api-keys.service.js';
import { SecurityAuditService } from '../audit/security-audit.service.js';
import { CollectionsService } from '../collections/collections.service.js';
import { DocumentsService } from '../documents/documents.service.js';
import { RateLimitConfig } from '../rate-limit/rate-limit.config.js';
import { RateLimitGuard } from '../rate-limit/rate-limit.guard.js';
import { RATE_LIMIT_STORE } from '../rate-limit/rate-limit.store.js';
import { SearchService } from '../search/search.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { UserApiKeysService } from '../api-keys/user-api-keys.service.js';
import { McpOrganizationAccessFactory } from './mcp-organization-access.js';
import { McpController } from './mcp.controller.js';
import {
  createKnowledgeHubMcpServer,
  type McpToolDependencies,
} from './mcp.server.js';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const DOC_ID = '33333333-3333-4333-8333-333333333333';
const OTHER_ORG_ID = '44444444-4444-4444-8444-444444444444';

type MembershipRow = {
  organizationId: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
  name: string;
};

function createPrisma(memberships: MembershipRow[] = []) {
  return {
    organization: {
      findUnique: vi.fn().mockResolvedValue({ id: ORG_ID, name: 'Acme' }),
    },
    membership: {
      findMany: vi.fn(({ take }: { take?: number }) =>
        Promise.resolve(
          memberships.slice(0, take ?? memberships.length).map((m) => ({
            organizationId: m.organizationId,
            role: m.role,
            organization: { id: m.organizationId, name: m.name },
          })),
        ),
      ),
      findUnique: vi.fn(
        ({
          where,
        }: {
          where: { userId_organizationId: { organizationId: string } };
        }) => {
          const match = memberships.find(
            (m) =>
              m.organizationId === where.userId_organizationId.organizationId,
          );
          return Promise.resolve(match ? { role: match.role } : null);
        },
      ),
    },
  };
}

function organizationKeyAccess() {
  return new McpOrganizationAccessFactory(
    createPrisma() as unknown as PrismaService,
  ).forContext(
    {
      kind: 'organization',
      apiKeyId: 'key-1',
      organizationId: ORG_ID,
      createdById: USER_ID,
      keyPrefix: 'kh_live_12345678',
    },
    vi.fn(),
  );
}

function userKeyAccess(
  memberships: MembershipRow[],
  rateLimitTenant = vi.fn().mockResolvedValue(undefined),
) {
  return new McpOrganizationAccessFactory(
    createPrisma(memberships) as unknown as PrismaService,
  ).forContext(
    {
      kind: 'user',
      apiKeyId: 'key-2',
      userId: USER_ID,
      keyPrefix: 'kh_user_12345678',
    },
    rateLimitTenant,
  );
}

async function connect(server: ReturnType<typeof createKnowledgeHubMcpServer>) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  return client;
}

function createDeps(): {
  deps: McpToolDependencies;
  collections: { list: ReturnType<typeof vi.fn> };
  documents: { list: ReturnType<typeof vi.fn> };
  search: { search: ReturnType<typeof vi.fn> };
  answers: { answer: ReturnType<typeof vi.fn> };
} {
  const collections = {
    list: vi
      .fn()
      .mockResolvedValue([
        { id: 'col-1', name: 'Policies', color: '#2563eb', documentCount: 2 },
      ]),
  };
  const documents = {
    list: vi.fn().mockResolvedValue({
      documents: [{ id: DOC_ID, title: 'Handbook', status: 'READY' }],
      nextCursor: null,
    }),
  };
  const search = {
    search: vi.fn().mockResolvedValue({
      results: [{ documentId: DOC_ID, title: 'Handbook', matches: [] }],
    }),
  };
  const answers = {
    answer: vi.fn().mockResolvedValue({
      status: 'answered',
      answer: 'Remote work is allowed two days per week.',
      citations: [],
    }),
  };

  return {
    deps: { collections, documents, search, answers },
    collections,
    documents,
    search,
    answers,
  };
}

describe('KnowledgeHub MCP server', () => {
  it('exposes the 5 read-only tools without accepting client organizationId and scopes every call to the authenticated tenant', async () => {
    const { deps, collections, documents, search, answers } = createDeps();
    const server = createKnowledgeHubMcpServer(organizationKeyAccess(), deps);

    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test-client', version: '1.0.0' });

    await server.connect(serverTransport);
    await client.connect(clientTransport);

    try {
      const listed = await client.listTools();
      const names = listed.tools.map((tool) => tool.name).sort();
      expect(names).toEqual([
        'ask_knowledge',
        'list_collections',
        'list_documents',
        'list_organizations',
        'search_knowledge',
      ]);

      for (const tool of listed.tools) {
        expect(tool.annotations?.readOnlyHint).toBe(true);
        const properties =
          (tool.inputSchema as { properties?: Record<string, unknown> })
            .properties ?? {};
        expect(properties).not.toHaveProperty('organizationId');
      }

      const colResult = await client.callTool({
        name: 'list_collections',
        arguments: {},
      });
      expect(colResult.isError).not.toBe(true);
      expect(collections.list).toHaveBeenCalledWith(ORG_ID);

      const docResult = await client.callTool({
        name: 'list_documents',
        arguments: { status: 'READY', limit: 10 },
      });
      expect(docResult.isError).not.toBe(true);
      expect(documents.list).toHaveBeenCalledWith(ORG_ID, {
        status: 'READY',
        limit: 10,
        order: 'createdAt_desc',
      });

      const searchResult = await client.callTool({
        name: 'search_knowledge',
        arguments: { query: 'remote work', limit: 5 },
      });
      expect(searchResult.isError).not.toBe(true);
      expect(search.search).toHaveBeenCalledWith(ORG_ID, {
        q: 'remote work',
        limit: 5,
      });

      const askResult = await client.callTool({
        name: 'ask_knowledge',
        arguments: { question: 'What is the remote work policy?' },
      });
      expect(askResult.isError).not.toBe(true);
      expect(answers.answer).toHaveBeenCalledWith(
        ORG_ID,
        null,
        'What is the remote work policy?',
        undefined,
        undefined,
        undefined,
      );
    } finally {
      await client.close();
      await server.close();
    }
  });

  it('surfaces HttpException messages cleanly as MCP tool errors', async () => {
    const { deps, answers } = createDeps();
    answers.answer.mockRejectedValue(
      new HttpException(
        'Daily answer limit reached for this organization',
        HttpStatus.TOO_MANY_REQUESTS,
      ),
    );

    const server = createKnowledgeHubMcpServer(organizationKeyAccess(), deps);

    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test-client', version: '1.0.0' });

    await server.connect(serverTransport);
    await client.connect(clientTransport);

    try {
      const result = await client.callTool({
        name: 'ask_knowledge',
        arguments: { question: 'Hello?' },
      });
      expect(result.isError).toBe(true);
      expect(result.content).toEqual([
        {
          type: 'text',
          text: 'Daily answer limit reached for this organization',
        },
      ]);
    } finally {
      await client.close();
      await server.close();
    }
  });
});

describe('McpController (Streamable HTTP)', () => {
  async function createApp(authenticateResult: unknown) {
    const { collections, documents, search, answers } = createDeps();
    const moduleRef = await Test.createTestingModule({
      controllers: [McpController],
      providers: [
        ApiKeyGuard,
        {
          provide: ApiKeysService,
          useValue: {
            authenticate: vi.fn().mockResolvedValue(authenticateResult),
          },
        },
        {
          provide: UserApiKeysService,
          useValue: { authenticate: vi.fn().mockResolvedValue(null) },
        },
        {
          provide: McpOrganizationAccessFactory,
          useValue: new McpOrganizationAccessFactory(
            createPrisma() as unknown as PrismaService,
          ),
        },
        { provide: SecurityAuditService, useValue: { record: vi.fn() } },
        { provide: CollectionsService, useValue: collections },
        { provide: DocumentsService, useValue: documents },
        { provide: SearchService, useValue: search },
        { provide: AnswersService, useValue: answers },
        {
          provide: RateLimitConfig,
          useValue: {
            budget: vi.fn().mockReturnValue({
              scope: 'tenant',
              limit: 20,
              windowMs: 60_000,
            }),
          },
        },
        {
          provide: RATE_LIMIT_STORE,
          useValue: {
            hit: vi.fn().mockResolvedValue({
              count: 1,
              resetAtMs: Date.now() + 60_000,
            }),
          },
        },
      ],
    })
      .overrideGuard(RateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const app = moduleRef.createNestApplication();
    await app.init();
    return { app, collections };
  }

  it('rejects unauthenticated POST /mcp requests with 401', async () => {
    const { app } = await createApp(null);
    try {
      await request(app.getHttpServer())
        .post('/mcp')
        .set('Accept', 'application/json, text/event-stream')
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
        .expect(401);
    } finally {
      await app.close();
    }
  });

  it('handles JSON-RPC tools/list over Streamable HTTP for a valid API key', async () => {
    const { app } = await createApp({
      kind: 'organization',
      apiKeyId: 'key-1',
      organizationId: ORG_ID,
      createdById: USER_ID,
      keyPrefix: 'kh_live_12345678',
    });

    try {
      const response = await request(app.getHttpServer())
        .post('/mcp')
        .set('Authorization', 'Bearer kh_live_valid_token_1234567890123456')
        .set('Accept', 'application/json, text/event-stream')
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
        .expect(200);

      const toolNames = (response.body.result.tools as Array<{ name: string }>)
        .map((t) => t.name)
        .sort();
      expect(toolNames).toEqual([
        'ask_knowledge',
        'list_collections',
        'list_documents',
        'list_organizations',
        'search_knowledge',
      ]);
    } finally {
      await app.close();
    }
  });

  it('rejects JSON-RPC batch arrays on POST /mcp with 400', async () => {
    const { app } = await createApp({
      kind: 'organization',
      apiKeyId: 'key-1',
      organizationId: ORG_ID,
      createdById: USER_ID,
      keyPrefix: 'kh_live_12345678',
    });

    try {
      await request(app.getHttpServer())
        .post('/mcp')
        .set('Authorization', 'Bearer kh_live_valid_token_1234567890123456')
        .set('Accept', 'application/json, text/event-stream')
        .send([
          { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} },
          { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
        ])
        .expect(400);
    } finally {
      await app.close();
    }
  });

  it('returns 405 Method Not Allowed on GET and DELETE /mcp', async () => {
    const { app } = await createApp(null);
    try {
      await request(app.getHttpServer())
        .get('/mcp')
        .expect(405)
        .expect('Allow', 'POST');

      await request(app.getHttpServer())
        .delete('/mcp')
        .expect(405)
        .expect('Allow', 'POST');
    } finally {
      await app.close();
    }
  });
});

describe('KnowledgeHub MCP server with a personal key', () => {
  const twoOrganizations: MembershipRow[] = [
    { organizationId: ORG_ID, role: 'VIEWER', name: 'Acme' },
    { organizationId: OTHER_ORG_ID, role: 'ADMIN', name: 'Globex' },
  ];

  it('exposes organizationId on every tenant tool and lists memberships', async () => {
    const { deps } = createDeps();
    const client = await connect(
      createKnowledgeHubMcpServer(userKeyAccess(twoOrganizations), deps),
    );
    try {
      const listed = await client.listTools();
      for (const tool of listed.tools) {
        const properties =
          (tool.inputSchema as { properties?: Record<string, unknown> })
            .properties ?? {};
        if (tool.name === 'list_organizations') {
          expect(properties).not.toHaveProperty('organizationId');
        } else {
          expect(properties).toHaveProperty('organizationId');
        }
      }

      const result = await client.callTool({
        name: 'list_organizations',
        arguments: {},
      });
      expect(result.structuredContent).toEqual({
        organizations: [
          { id: ORG_ID, name: 'Acme', role: 'VIEWER' },
          { id: OTHER_ORG_ID, name: 'Globex', role: 'ADMIN' },
        ],
      });
    } finally {
      await client.close();
    }
  });

  it('queries the requested organization and rate limits that tenant', async () => {
    const { deps, search } = createDeps();
    const rateLimitTenant = vi.fn().mockResolvedValue(undefined);
    const client = await connect(
      createKnowledgeHubMcpServer(
        userKeyAccess(twoOrganizations, rateLimitTenant),
        deps,
      ),
    );
    try {
      const result = await client.callTool({
        name: 'search_knowledge',
        arguments: { query: 'policy', organizationId: OTHER_ORG_ID },
      });
      expect(result.isError).not.toBe(true);
      expect(search.search).toHaveBeenCalledWith(OTHER_ORG_ID, {
        q: 'policy',
        limit: 8,
      });
      expect(rateLimitTenant).toHaveBeenCalledWith(OTHER_ORG_ID);
    } finally {
      await client.close();
    }
  });

  it('refuses organizations the key owner does not belong to', async () => {
    const { deps, documents } = createDeps();
    const client = await connect(
      createKnowledgeHubMcpServer(
        userKeyAccess([
          { organizationId: ORG_ID, role: 'OWNER', name: 'Acme' },
        ]),
        deps,
      ),
    );
    try {
      const result = await client.callTool({
        name: 'list_documents',
        arguments: { organizationId: OTHER_ORG_ID },
      });
      expect(result.isError).toBe(true);
      expect(result.content).toEqual([
        { type: 'text', text: 'You are not a member of this organization' },
      ]);
      expect(documents.list).not.toHaveBeenCalled();
    } finally {
      await client.close();
    }
  });

  it('defaults to the only organization and requires a choice when there are several', async () => {
    const single = createDeps();
    const singleClient = await connect(
      createKnowledgeHubMcpServer(
        userKeyAccess([
          { organizationId: ORG_ID, role: 'MEMBER', name: 'Acme' },
        ]),
        single.deps,
      ),
    );
    try {
      await singleClient.callTool({ name: 'list_collections', arguments: {} });
      expect(single.collections.list).toHaveBeenCalledWith(ORG_ID);
    } finally {
      await singleClient.close();
    }

    const multi = createDeps();
    const multiClient = await connect(
      createKnowledgeHubMcpServer(userKeyAccess(twoOrganizations), multi.deps),
    );
    try {
      const result = await multiClient.callTool({
        name: 'ask_knowledge',
        arguments: { question: 'Hello?' },
      });
      expect(result.isError).toBe(true);
      expect(JSON.stringify(result.content)).toContain('list_organizations');
      expect(multi.answers.answer).not.toHaveBeenCalled();
    } finally {
      await multiClient.close();
    }
  });
});
