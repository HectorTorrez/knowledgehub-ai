import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateOrganizationApiKeyResponse,
  OrganizationApiKeyListResponse,
  OrganizationApiKeySummary,
} from '@knowledgehub/shared-types';
import type { OrganizationApiKeyAuthContext } from './api-key-auth-context.js';
import { ActivityService } from '../activity/activity.service.js';
import { SecurityAuditService } from '../audit/security-audit.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import { requireCapability } from '../organizations/require-owner.js';
import { listCursorFilter, toListPage } from '../common/list-cursor.js';
import type { ListPageInput } from '../common/list-page.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  generateApiKey,
  hashApiKey,
  isApiKeyFormat,
} from './api-key.crypto.js';
import type { CreateApiKeyInput } from './dto/create-api-key.schema.js';

const MAX_ACTIVE_API_KEYS_PER_ORG = 25;
const LAST_USED_UPDATE_INTERVAL_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

type ApiKeyRow = Prisma.OrganizationApiKeyGetPayload<{
  select: {
    id: true;
    name: true;
    keyPrefix: true;
    lastUsedAt: true;
    expiresAt: true;
    revokedAt: true;
    createdAt: true;
    createdBy: {
      select: { id: true; firstName: true; lastName: true; email: true };
    };
  };
}>;

const API_KEY_PUBLIC_SELECT = {
  id: true,
  name: true,
  keyPrefix: true,
  lastUsedAt: true,
  expiresAt: true,
  revokedAt: true,
  createdAt: true,
  createdBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
} as const;

function toApiKeySummary(row: ApiKeyRow): OrganizationApiKeySummary {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    createdBy: row.createdBy,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class ApiKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly audit: SecurityAuditService,
  ) {}

  async list(
    context: OrganizationContext,
    input: ListPageInput,
  ): Promise<OrganizationApiKeyListResponse> {
    await requireCapability(
      this.prisma,
      context,
      'organization.manage',
      'view API keys',
    );

    const rows = await this.prisma.organizationApiKey.findMany({
      where: {
        organizationId: context.organizationId,
        ...(input.cursor ? listCursorFilter(input.cursor, 'desc') : {}),
      },
      select: API_KEY_PUBLIC_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: input.limit + 1,
    });
    const page = toListPage(rows, input.limit);

    return {
      apiKeys: page.rows.map(toApiKeySummary),
      nextCursor: page.nextCursor,
    };
  }

  async create(
    context: OrganizationContext,
    input: CreateApiKeyInput,
  ): Promise<CreateOrganizationApiKeyResponse> {
    const generated = generateApiKey();
    const now = new Date();
    const expiresAt =
      input.expiresInDays != null
        ? new Date(now.getTime() + input.expiresInDays * DAY_MS)
        : null;

    const row = await this.prisma.$transaction(async (tx) => {
      await requireCapability(
        tx,
        context,
        'organization.manage',
        'create API keys',
      );

      const activeCount = await tx.organizationApiKey.count({
        where: {
          organizationId: context.organizationId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      });

      if (activeCount >= MAX_ACTIVE_API_KEYS_PER_ORG) {
        throw new ConflictException(
          `An organization can have at most ${MAX_ACTIVE_API_KEYS_PER_ORG} active API keys`,
        );
      }

      const created = await tx.organizationApiKey.create({
        data: {
          organizationId: context.organizationId,
          createdById: context.userId,
          name: input.name,
          keyPrefix: generated.keyPrefix,
          keyHash: generated.keyHash,
          expiresAt,
        },
        select: API_KEY_PUBLIC_SELECT,
      });

      await this.activity.record(tx, {
        organizationId: context.organizationId,
        actorId: context.userId,
        action: 'API_KEY_CREATED',
        targetType: 'api_key',
        targetId: created.id,
        metadata: { name: created.name, keyPrefix: created.keyPrefix },
      });

      return created;
    });

    this.audit.record('api_key.created', {
      organizationId: context.organizationId,
      actorId: context.userId,
      apiKeyId: row.id,
      keyPrefix: row.keyPrefix,
    });

    return {
      apiKey: toApiKeySummary(row),
      plaintextKey: generated.plaintextKey,
    };
  }

  async revoke(context: OrganizationContext, apiKeyId: string): Promise<void> {
    const revoked = await this.prisma.$transaction(async (tx) => {
      await requireCapability(
        tx,
        context,
        'organization.manage',
        'revoke API keys',
      );

      const existing = await tx.organizationApiKey.findFirst({
        where: { id: apiKeyId, organizationId: context.organizationId },
        select: { id: true, name: true, keyPrefix: true, revokedAt: true },
      });

      if (!existing) {
        throw new NotFoundException('API key not found');
      }

      if (existing.revokedAt !== null) {
        return null;
      }

      await tx.organizationApiKey.updateMany({
        where: {
          id: apiKeyId,
          organizationId: context.organizationId,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });

      await this.activity.record(tx, {
        organizationId: context.organizationId,
        actorId: context.userId,
        action: 'API_KEY_REVOKED',
        targetType: 'api_key',
        targetId: existing.id,
        metadata: { name: existing.name, keyPrefix: existing.keyPrefix },
      });

      return existing;
    });

    if (revoked) {
      this.audit.record('api_key.revoked', {
        organizationId: context.organizationId,
        actorId: context.userId,
        apiKeyId: revoked.id,
        keyPrefix: revoked.keyPrefix,
      });
    }
  }

  async authenticate(
    plaintextKey: string,
  ): Promise<OrganizationApiKeyAuthContext | null> {
    if (!isApiKeyFormat(plaintextKey)) {
      return null;
    }

    const keyHash = hashApiKey(plaintextKey);
    const row = await this.prisma.organizationApiKey.findUnique({
      where: { keyHash },
      select: {
        id: true,
        organizationId: true,
        createdById: true,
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
      void this.prisma.organizationApiKey
        .updateMany({
          where: { id: row.id, organizationId: row.organizationId },
          data: { lastUsedAt: now },
        })
        .catch(() => undefined);
    }

    return {
      kind: 'organization',
      apiKeyId: row.id,
      organizationId: row.organizationId,
      createdById: row.createdById,
      keyPrefix: row.keyPrefix,
    };
  }
}
