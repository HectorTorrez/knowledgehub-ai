import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { ActivityService } from '../activity/activity.service.js';
import type { SecurityAuditService } from '../audit/security-audit.service.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { API_KEY_PREFIX, hashApiKey } from './api-key.crypto.js';
import { ApiKeysService } from './api-keys.service.js';

const ORG_A = '11111111-1111-4111-8111-111111111111';
const USER_A = '22222222-2222-4222-8222-222222222222';
const KEY_ID = '33333333-3333-4333-8333-333333333333';

function makeContext(
  role: OrganizationContext['role'] = 'ADMIN',
): OrganizationContext {
  return {
    organizationId: ORG_A,
    userId: USER_A,
    role,
    isDemoAccount: false,
    organization: {
      id: ORG_A,
      name: 'Acme',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };
}

function createHarness(
  membershipRole: 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER' = 'ADMIN',
) {
  const organizationApiKey = {
    findMany: vi.fn(),
    count: vi.fn().mockResolvedValue(0),
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
  };

  const membership = {
    findUnique: vi.fn().mockResolvedValue({ role: membershipRole }),
  };

  const prisma = {
    organizationApiKey,
    membership,
    $transaction: vi.fn((fn: (tx: unknown) => Promise<unknown>) =>
      fn({ organizationApiKey, membership }),
    ),
  };

  const activity = {
    record: vi.fn().mockResolvedValue(undefined),
  };

  const audit = {
    record: vi.fn(),
  };

  const service = new ApiKeysService(
    prisma as unknown as PrismaService,
    activity as unknown as ActivityService,
    audit as unknown as SecurityAuditService,
  );

  return { service, prisma, organizationApiKey, membership, activity, audit };
}

describe('ApiKeysService', () => {
  it('creates an API key, stores only its SHA-256 hash, and records activity and audit events', async () => {
    const { service, organizationApiKey, activity, audit } =
      createHarness('ADMIN');
    const now = new Date();
    organizationApiKey.create.mockImplementation(async ({ data }) => ({
      id: KEY_ID,
      name: data.name,
      keyPrefix: data.keyPrefix,
      lastUsedAt: null,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: now,
      createdBy: {
        id: USER_A,
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@acme.test',
      },
    }));

    const result = await service.create(makeContext('ADMIN'), {
      name: 'Claude Desktop',
      expiresInDays: 30,
    });

    expect(result.plaintextKey.startsWith(API_KEY_PREFIX)).toBe(true);
    expect(result.apiKey.name).toBe('Claude Desktop');
    expect(result.apiKey.keyPrefix).toBe(result.plaintextKey.slice(0, 16));

    const stored = organizationApiKey.create.mock.calls[0]?.[0]?.data;
    expect(stored.keyHash).toBe(hashApiKey(result.plaintextKey));
    expect(stored.keyHash).not.toBe(result.plaintextKey);
    expect(stored.organizationId).toBe(ORG_A);

    expect(activity.record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        organizationId: ORG_A,
        actorId: USER_A,
        action: 'API_KEY_CREATED',
        targetId: KEY_ID,
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      'api_key.created',
      expect.objectContaining({ organizationId: ORG_A, apiKeyId: KEY_ID }),
    );
  });

  it('rejects non-admin roles from creating or listing API keys', async () => {
    const { service } = createHarness('MEMBER');

    await expect(
      service.list(makeContext('MEMBER'), { limit: 25 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.create(makeContext('MEMBER'), { name: 'Cursor' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('enforces the maximum active API keys per organization', async () => {
    const { service, organizationApiKey } = createHarness('OWNER');
    organizationApiKey.count.mockResolvedValue(25);

    await expect(
      service.create(makeContext('OWNER'), { name: 'Overflow key' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('scopes revocation to the caller organization', async () => {
    const { service, organizationApiKey } = createHarness('ADMIN');
    organizationApiKey.findFirst.mockResolvedValue(null);

    await expect(
      service.revoke(makeContext('ADMIN'), KEY_ID),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(organizationApiKey.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: KEY_ID, organizationId: ORG_A },
      }),
    );
  });

  it('authenticates active keys and rejects revoked, expired, or malformed keys', async () => {
    const { service, organizationApiKey } = createHarness('ADMIN');
    const validKey = `${API_KEY_PREFIX}${'a'.repeat(43)}`;

    expect(await service.authenticate('not-a-valid-key')).toBeNull();
    expect(organizationApiKey.findUnique).not.toHaveBeenCalled();

    organizationApiKey.findUnique.mockResolvedValueOnce({
      id: KEY_ID,
      organizationId: ORG_A,
      createdById: USER_A,
      keyPrefix: validKey.slice(0, 16),
      lastUsedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    const active = await service.authenticate(validKey);
    expect(active).toEqual({
      kind: 'organization',
      apiKeyId: KEY_ID,
      organizationId: ORG_A,
      createdById: USER_A,
      keyPrefix: validKey.slice(0, 16),
    });

    organizationApiKey.findUnique.mockResolvedValueOnce({
      id: KEY_ID,
      organizationId: ORG_A,
      createdById: USER_A,
      keyPrefix: validKey.slice(0, 16),
      lastUsedAt: null,
      expiresAt: null,
      revokedAt: new Date(),
    });
    expect(await service.authenticate(validKey)).toBeNull();

    organizationApiKey.findUnique.mockResolvedValueOnce({
      id: KEY_ID,
      organizationId: ORG_A,
      createdById: USER_A,
      keyPrefix: validKey.slice(0, 16),
      lastUsedAt: null,
      expiresAt: new Date(Date.now() - 1000),
      revokedAt: null,
    });
    expect(await service.authenticate(validKey)).toBeNull();
  });
});
