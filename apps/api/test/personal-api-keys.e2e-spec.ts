import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { ANSWER_PROVIDER } from '../src/answers/answer-provider.port.js';
import { ACCESS_TOKEN_COOKIE } from '../src/auth/cookies.js';
import { EMBEDDING_PROVIDER } from '../src/embeddings/embedding-provider.port.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { FakeAnswerProvider } from './support/fake-answer-provider.js';
import { FakeEmbeddingProvider } from './support/fake-embedding-provider.js';

interface ToolCallResult {
  isError?: boolean;
  content: Array<{ type: string; text: string }>;
  structuredContent?: Record<string, unknown>;
}

describe('personal API keys (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const users: string[] = [];
  const organizations: string[] = [];
  let authA: string;
  let authB: string;
  let personalKeyId: string;
  let personalKey: string;

  async function register() {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: `${randomUUID()}@example.test`,
        password: 'correct horse battery staple',
        firstName: 'Ada',
        lastName: 'Lovelace',
      })
      .expect(201);
    users.push(response.body.user.id);
    const cookie = (response.headers['set-cookie'] as unknown as string[]).find(
      (value) => value.startsWith(`${ACCESS_TOKEN_COOKIE}=`),
    )!;
    return `Bearer ${cookie.slice(ACCESS_TOKEN_COOKIE.length + 1).split(';')[0]}`;
  }

  async function createOrganization(auth: string) {
    const response = await request(app.getHttpServer())
      .post('/organizations')
      .set('Authorization', auth)
      .send({ name: `Org ${randomUUID()}` })
      .expect(201);
    organizations.push(response.body.organization.id);
    return response.body.organization.id as string;
  }

  function callTool(
    key: string,
    name: string,
    args: Record<string, unknown> = {},
  ) {
    return request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${key}`)
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args },
      });
  }

  async function toolResult(
    key: string,
    name: string,
    args: Record<string, unknown> = {},
  ): Promise<ToolCallResult> {
    const response = await callTool(key, name, args).expect(200);
    return response.body.result as ToolCallResult;
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EMBEDDING_PROVIDER)
      .useValue(new FakeEmbeddingProvider())
      .overrideProvider(ANSWER_PROVIDER)
      .useValue(new FakeAnswerProvider())
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    await app.init();
    prisma = app.get(PrismaService);

    authA = await register();
    authB = await register();
    await createOrganization(authA);
    await createOrganization(authB);

    const created = await request(app.getHttpServer())
      .post('/auth/api-keys')
      .set('Authorization', authA)
      .send({ name: 'Laptop', expiresInDays: 30 })
      .expect(201);
    personalKeyId = created.body.apiKey.id;
    personalKey = created.body.plaintextKey;
  });

  afterAll(async () => {
    await prisma.organization.deleteMany({
      where: { id: { in: organizations } },
    });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await app.close();
  });

  it('issues a kh_user_ key that only its owner can list', async () => {
    expect(personalKey.startsWith('kh_user_')).toBe(true);

    const own = await request(app.getHttpServer())
      .get('/auth/api-keys')
      .set('Authorization', authA)
      .expect(200);
    expect(own.body.apiKeys).toHaveLength(1);
    expect(JSON.stringify(own.body)).not.toContain(personalKey);

    const other = await request(app.getHttpServer())
      .get('/auth/api-keys')
      .set('Authorization', authB)
      .expect(200);
    expect(other.body.apiKeys).toEqual([]);

    await request(app.getHttpServer())
      .delete(`/auth/api-keys/${personalKeyId}`)
      .set('Authorization', authB)
      .expect(404);
  });

  it('lists and queries only the organizations its owner belongs to', async () => {
    const listed = await toolResult(personalKey, 'list_organizations');
    expect(listed.structuredContent).toEqual({
      organizations: [
        expect.objectContaining({ id: organizations[0], role: 'OWNER' }),
      ],
    });

    const own = await toolResult(personalKey, 'list_documents');
    expect(own.isError).not.toBe(true);

    const foreign = await toolResult(personalKey, 'search_knowledge', {
      query: 'private',
      organizationId: organizations[1],
    });
    expect(foreign.isError).toBe(true);
    expect(foreign.content[0].text).toBe(
      'You are not a member of this organization',
    );
  });

  it('follows membership changes on the next request', async () => {
    await prisma.membership.create({
      data: {
        userId: users[0],
        organizationId: organizations[1],
        role: 'VIEWER',
      },
    });

    const ambiguous = await toolResult(personalKey, 'list_collections');
    expect(ambiguous.isError).toBe(true);
    expect(ambiguous.content[0].text).toContain('list_organizations');

    const joined = await toolResult(personalKey, 'list_collections', {
      organizationId: organizations[1],
    });
    expect(joined.isError).not.toBe(true);

    await prisma.membership.delete({
      where: {
        userId_organizationId: {
          userId: users[0],
          organizationId: organizations[1],
        },
      },
    });

    const removed = await toolResult(personalKey, 'list_collections', {
      organizationId: organizations[1],
    });
    expect(removed.isError).toBe(true);
  });

  it('stops authenticating once revoked', async () => {
    await request(app.getHttpServer())
      .delete(`/auth/api-keys/${personalKeyId}`)
      .set('Authorization', authA)
      .expect(204);

    await callTool(personalKey, 'list_organizations').expect(401);
  });
});
