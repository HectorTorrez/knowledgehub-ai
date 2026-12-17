import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { SecurityAuditService } from '../audit/security-audit.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  API_KEY_PREFIX,
  USER_API_KEY_PREFIX,
  hashApiKey,
} from './api-key.crypto.js';
import { UserApiKeysService } from './user-api-keys.service.js';

const USER_A = '22222222-2222-4222-8222-222222222222';
const KEY_ID = '33333333-3333-4333-8333-333333333333';

function createHarness() {
  const userApiKey = {
    findMany: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(0),
    create: vi.fn(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({
        id: KEY_ID,
        name: data.name,
        keyPrefix: data.keyPrefix,
        lastUsedAt: null,
        expiresAt: data.expiresAt,
        revokedAt: null,
        createdAt: new Date(),
      }),
    ),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
  };
  const prisma = {
    userApiKey,
    $transaction: vi.fn((fn: (tx: unknown) => Promise<unknown>) =>
      fn({ userApiKey }),
    ),
  };
  const audit = { record: vi.fn() };
  const service = new UserApiKeysService(
    prisma as unknown as PrismaService,
    audit as unknown as SecurityAuditService,
  );
  return { service, userApiKey, audit };
}

describe('UserApiKeysService', () => {
  it('creates a kh_user_ key, stores only its hash, and returns it once', async () => {
    const { service, userApiKey, audit } = createHarness();

    const result = await service.create(USER_A, {
      name: 'Laptop',
      expiresInDays: 30,
    });

    expect(result.plaintextKey.startsWith(USER_API_KEY_PREFIX)).toBe(true);
    const stored = userApiKey.create.mock.calls[0][0].data;
    expect(stored.userId).toBe(USER_A);
    expect(stored.keyHash).toBe(hashApiKey(result.plaintextKey));
    expect(JSON.stringify(stored)).not.toContain(result.plaintextKey);
    expect(audit.record).toHaveBeenCalledWith(
      'api_key.created',
      expect.objectContaining({ scope: 'user', actorId: USER_A }),
    );
  });

  it('caps active personal keys per user', async () => {
    const { service, userApiKey } = createHarness();
    userApiKey.count.mockResolvedValue(10);

    await expect(
      service.create(USER_A, { name: 'One too many' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(userApiKey.create).not.toHaveBeenCalled();
  });

  it('only revokes keys owned by the caller', async () => {
    const { service, userApiKey } = createHarness();
    userApiKey.findFirst.mockResolvedValue(null);

    await expect(service.revoke(USER_A, KEY_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(userApiKey.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: KEY_ID, userId: USER_A } }),
    );
    expect(userApiKey.updateMany).not.toHaveBeenCalled();
  });

  it('authenticates active keys and rejects revoked, expired, or organization keys', async () => {
    const { service, userApiKey } = createHarness();
    const key = `${USER_API_KEY_PREFIX}${'a'.repeat(43)}`;
    const row = {
      id: KEY_ID,
      userId: USER_A,
      keyPrefix: key.slice(0, 16),
      lastUsedAt: null,
      expiresAt: null,
      revokedAt: null,
    };

    userApiKey.findUnique.mockResolvedValue(row);
    await expect(service.authenticate(key)).resolves.toEqual({
      kind: 'user',
      apiKeyId: KEY_ID,
      userId: USER_A,
      keyPrefix: row.keyPrefix,
    });

    userApiKey.findUnique.mockResolvedValue({ ...row, revokedAt: new Date() });
    await expect(service.authenticate(key)).resolves.toBeNull();

    userApiKey.findUnique.mockResolvedValue({
      ...row,
      expiresAt: new Date(Date.now() - 1000),
    });
    await expect(service.authenticate(key)).resolves.toBeNull();

    userApiKey.findUnique.mockClear();
    await expect(
      service.authenticate(`${API_KEY_PREFIX}${'a'.repeat(43)}`),
    ).resolves.toBeNull();
    expect(userApiKey.findUnique).not.toHaveBeenCalled();
  });
});
