import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  DEMO_CONTENT_RETENTION_MS,
  DemoCleanupService,
} from './demo-cleanup.service.js';

const NOW = new Date('2026-12-17T20:00:00.000Z');
const CUTOFF = new Date(NOW.getTime() - DEMO_CONTENT_RETENTION_MS);

function buildService(demoUser: { id: string } | null) {
  const client = {
    user: { findUnique: vi.fn(async () => demoUser) },
    conversation: { deleteMany: vi.fn(() => Promise.resolve({ count: 2 })) },
    answer: { deleteMany: vi.fn(() => Promise.resolve({ count: 3 })) },
    document: { deleteMany: vi.fn(() => Promise.resolve({ count: 1 })) },
    $transaction: vi.fn((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    ),
  };
  const prisma = { unscoped: client } as unknown as PrismaService;
  return { service: new DemoCleanupService(prisma), client };
}

describe('DemoCleanupService.removeExpiredContent', () => {
  it('removes demo uploads, conversations and answers older than the retention window', async () => {
    const { service, client } = buildService({ id: 'demo-user' });

    const removed = await service.removeExpiredContent(NOW);

    expect(removed).toEqual({ conversations: 2, answers: 3, documents: 1 });
    expect(client.conversation.deleteMany).toHaveBeenCalledWith({
      where: { createdById: 'demo-user', createdAt: { lt: CUTOFF } },
    });
    expect(client.answer.deleteMany).toHaveBeenCalledWith({
      where: { askedById: 'demo-user', createdAt: { lt: CUTOFF } },
    });
    expect(client.document.deleteMany).toHaveBeenCalledWith({
      where: {
        uploadedById: 'demo-user',
        isSample: false,
        createdAt: { lt: CUTOFF },
      },
    });
  });

  it('keeps everything when the demo account does not exist', async () => {
    const { service, client } = buildService(null);

    const removed = await service.removeExpiredContent(NOW);

    expect(removed).toEqual({ conversations: 0, answers: 0, documents: 0 });
    expect(client.$transaction).not.toHaveBeenCalled();
  });
});
