import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DEMO_ACCOUNT_EMAIL } from './demo-account.js';
import { DemoAccountGuard } from './demo-account.guard.js';

function context(auth?: { userId: string; sessionId: string }) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ auth }) }),
  } as unknown as ExecutionContext;
}

function guardFor(user: { email: string } | null) {
  const prisma = {
    user: { findUnique: vi.fn().mockResolvedValue(user) },
  } as unknown as PrismaService;
  return new DemoAccountGuard(prisma);
}

const auth = { userId: 'user-1', sessionId: 'session-1' };

describe('DemoAccountGuard', () => {
  it('lets a regular account through', async () => {
    await expect(
      guardFor({ email: 'someone@example.com' }).canActivate(context(auth)),
    ).resolves.toBe(true);
  });

  it('forbids the shared demo account', async () => {
    await expect(
      guardFor({ email: DEMO_ACCOUNT_EMAIL }).canActivate(context(auth)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects an unauthenticated request', async () => {
    await expect(
      guardFor({ email: 'someone@example.com' }).canActivate(context()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a session whose user no longer exists', async () => {
    await expect(
      guardFor(null).canActivate(context(auth)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
