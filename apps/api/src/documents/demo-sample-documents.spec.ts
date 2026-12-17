import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { ActivityService } from '../activity/activity.service.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { UsageService } from '../rate-limit/usage.service.js';
import type { ObjectStorage } from '../storage/object-storage.port.js';
import type { StorageConfig } from '../storage/storage.config.js';
import { DocumentsService } from './documents.service.js';
import type { fetchDocumentUrl } from './url-fetcher.js';

function serviceWith(document: { isSample: boolean } | null) {
  const prisma = {
    document: { findFirst: vi.fn(async () => document) },
  } as unknown as PrismaService;
  return new DocumentsService(
    prisma,
    {} as ObjectStorage,
    {} as StorageConfig,
    {} as ActivityService,
    {} as UsageService,
    vi.fn() as unknown as typeof fetchDocumentUrl,
  );
}

function context(isDemoAccount: boolean): OrganizationContext {
  return {
    organizationId: 'org-1',
    userId: 'user-1',
    role: 'MEMBER',
    isDemoAccount,
    organization: {
      id: 'org-1',
      name: 'Northwind Labs',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };
}

describe('DocumentsService.assertDemoAccountMayChange', () => {
  it('forbids the demo account from changing a sample document', async () => {
    await expect(
      serviceWith({ isSample: true }).assertDemoAccountMayChange(
        context(true),
        'doc-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lets the demo account change documents uploaded during the demo', async () => {
    await expect(
      serviceWith({ isSample: false }).assertDemoAccountMayChange(
        context(true),
        'doc-1',
      ),
    ).resolves.toBeUndefined();
  });

  it('never restricts regular accounts', async () => {
    await expect(
      serviceWith({ isSample: true }).assertDemoAccountMayChange(
        context(false),
        'doc-1',
      ),
    ).resolves.toBeUndefined();
  });
});
