import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateUserApiKeyResponse,
  UserApiKeyListResponse,
  UserApiKeySummary,
} from '@knowledgehub/shared-types';
import { SecurityAuditService } from '../audit/security-audit.service.js';
import { listCursorFilter, toListPage } from '../common/list-cursor.js';
import type { ListPageInput } from '../common/list-page.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UserApiKeyAuthContext } from './api-key-auth-context.js';
import {
  USER_API_KEY_PREFIX,
  generateApiKey,
  hashApiKey,
  isApiKeyFormat,
} from './api-key.crypto.js';
import type { CreateApiKeyInput } from './dto/create-api-key.schema.js';

const MAX_ACTIVE_API_KEYS_PER_USER = 10;
const LAST_USED_UPDATE_INTERVAL_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

const USER_API_KEY_PUBLIC_SELECT = {
  id: true,
  name: true,
  keyPrefix: true,
  lastUsedAt: true,
  expiresAt: true,
  revokedAt: true,
  createdAt: true,
} as const;

interface UserApiKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

function toSummary(row: UserApiKeyRow): UserApiKeySummary {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class UserApiKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: SecurityAuditService,
  ) {}

  async list(
    userId: string,
    input: ListPageInput,
  ): Promise<UserApiKeyListResponse> {
    const rows = await this.prisma.userApiKey.findMany({
      where: {
        userId,
        ...(input.cursor ? listCursorFilter(input.cursor, 'desc') : {}),
      },
      select: USER_API_KEY_PUBLIC_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: input.limit + 1,
    });
    const page = toListPage(rows, input.limit);

    return { apiKeys: page.rows.map(toSummary), nextCursor: page.nextCursor };
  }

  async create(
    userId: string,
    input: CreateApiKeyInput,
  ): Promise<CreateUserApiKeyResponse> {
    const generated = generateApiKey(USER_API_KEY_PREFIX);
    const now = new Date();
    const expiresAt =
      input.expiresInDays != null
        ? new Date(now.getTime() + input.expiresInDays * DAY_MS)
        : null;

    const row = await this.prisma.$transaction(async (tx) => {
      const activeCount = await tx.userApiKey.count({
        where: {
          userId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      });

      if (activeCount >= MAX_ACTIVE_API_KEYS_PER_USER) {
        throw new ConflictException(
          `You can have at most ${MAX_ACTIVE_API_KEYS_PER_USER} active personal API keys`,
        );
      }

      return tx.userApiKey.create({
        data: {
          userId,
          name: input.name,
          keyPrefix: generated.keyPrefix,
          keyHash: generated.keyHash,
          expiresAt,
        },
        select: USER_API_KEY_PUBLIC_SELECT,
      });
    });

    this.audit.record('api_key.created', {
      scope: 'user',
      actorId: userId,
      apiKeyId: row.id,
      keyPrefix: row.keyPrefix,
    });

    return { apiKey: toSummary(row), plaintextKey: generated.plaintextKey };
  }

  async revoke(userId: string, apiKeyId: string): Promise<void> {
    const existing = await this.prisma.userApiKey.findFirst({
      where: { id: apiKeyId, userId },
      select: { id: true, keyPrefix: true, revokedAt: true },
    });

    if (!existing) {
      throw new NotFoundException('API key not found');
    }

    if (existing.revokedAt !== null) {
      return;
    }

    await this.prisma.userApiKey.updateMany({
      where: { id: apiKeyId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    this.audit.record('api_key.revoked', {
      scope: 'user',
      actorId: userId,
      apiKeyId: existing.id,
      keyPrefix: existing.keyPrefix,
    });
  }

  async authenticate(
    plaintextKey: string,
  ): Promise<UserApiKeyAuthContext | null> {
    if (!isApiKeyFormat(plaintextKey, USER_API_KEY_PREFIX)) {
      return null;
    }

    const row = await this.prisma.userApiKey.findUnique({
      where: { keyHash: hashApiKey(plaintextKey) },
      select: {
        id: true,
        userId: true,
        keyPrefix: true,
        lastUsedAt: true,
        expiresAt: true,
        revokedAt: true,
      },
    });

    const now = new Date();
    if (!row || row.revokedAt !== null) {
      return null;
    }

    if (row.expiresAt !== null && row.expiresAt <= now) {
      return null;
    }

    const shouldTouchLastUsed =
      row.lastUsedAt === null ||
      now.getTime() - row.lastUsedAt.getTime() >= LAST_USED_UPDATE_INTERVAL_MS;

    if (shouldTouchLastUsed) {
      void this.prisma.userApiKey
        .updateMany({
          where: { id: row.id, userId: row.userId },
          data: { lastUsedAt: now },
        })
        .catch(() => undefined);
    }

    return {
      kind: 'user',
      apiKeyId: row.id,
      userId: row.userId,
      keyPrefix: row.keyPrefix,
    };
  }
}
