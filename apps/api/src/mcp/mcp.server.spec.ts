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
import { McpController } from './mcp.controller.js';
import {
  createKnowledgeHubMcpServer,
  type McpToolDependencies,
} from './mcp.server.js';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const DOC_ID = '33333333-3333-4333-8333-333333333333';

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
  it('exposes the 4 read-only tools without accepting client organizationId and scopes every call to the authenticated tenant', async () => {
    const { deps, collections, documents, search, answers } = createDeps();
    const server = createKnowledgeHubMcpServer(
      {
        apiKeyId: 'key-1',
        organizationId: ORG_ID,
        createdById: USER_ID,
        keyPrefix: 'kh_live_12345678',
      },
      deps,
    );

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

    const server = createKnowledgeHubMcpServer(
      {
        apiKeyId: 'key-1',
        organizationId: ORG_ID,
        createdById: null,
        keyPrefix: 'kh_live_12345678',
      },
      deps,
    );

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
        'search_knowledge',
      ]);
    } finally {
      await app.close();
    }
  });

  it('rejects JSON-RPC batch arrays on POST /mcp with 400', async () => {
    const { app } = await createApp({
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
