import {
  HttpException,
  HttpStatus,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { SecurityAuditService } from '../audit/security-audit.service.js';
import type { RateLimitStore } from '../rate-limit/rate-limit.store.js';
import {
  ApiKeyGuard,
  type ApiKeyAuthenticatedRequest,
} from './api-key.guard.js';
import type { ApiKeysService } from './api-keys.service.js';
import type { UserApiKeysService } from './user-api-keys.service.js';

function createContext(
  request: Partial<ApiKeyAuthenticatedRequest>,
  setHeader = vi.fn(),
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({ setHeader }),
    }),
  } as unknown as ExecutionContext;
}

function createRateLimitStore(count = 1): RateLimitStore {
  return {
    hit: vi.fn().mockResolvedValue({
      count,
      resetAtMs: Date.now() + 60_000,
    }),
  };
}

describe('ApiKeyGuard', () => {
  it('rejects requests without a Bearer token', async () => {
    const apiKeys = { authenticate: vi.fn() };
    const audit = { record: vi.fn() };
    const guard = new ApiKeyGuard(
      apiKeys as unknown as ApiKeysService,
      { authenticate: vi.fn() } as unknown as UserApiKeysService,
      audit as unknown as SecurityAuditService,
      createRateLimitStore(),
    );

    await expect(
      guard.canActivate(
        createContext({ headers: {}, path: '/mcp', ip: '127.0.0.1' }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(apiKeys.authenticate).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      'api_key.auth_failed',
      expect.objectContaining({ reason: 'missing_token' }),
    );
  });

  it('rejects invalid or revoked API keys', async () => {
    const apiKeys = { authenticate: vi.fn().mockResolvedValue(null) };
    const audit = { record: vi.fn() };
    const guard = new ApiKeyGuard(
      apiKeys as unknown as ApiKeysService,
      { authenticate: vi.fn() } as unknown as UserApiKeysService,
      audit as unknown as SecurityAuditService,
      createRateLimitStore(),
    );

    await expect(
      guard.canActivate(
        createContext({
          headers: { authorization: 'Bearer kh_live_invalid_token_1234567890' },
          path: '/mcp',
          ip: '127.0.0.1',
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(audit.record).toHaveBeenCalledWith(
      'api_key.auth_failed',
      expect.objectContaining({ reason: 'invalid_or_revoked' }),
    );
  });

  it('rate limits excessive requests per IP before hitting the database', async () => {
    const apiKeys = { authenticate: vi.fn() };
    const audit = { record: vi.fn() };
    const setHeader = vi.fn();
    const guard = new ApiKeyGuard(
      apiKeys as unknown as ApiKeysService,
      { authenticate: vi.fn() } as unknown as UserApiKeysService,
      audit as unknown as SecurityAuditService,
      createRateLimitStore(121),
    );

    let thrown: unknown;
    try {
      await guard.canActivate(
        createContext(
          {
            headers: {
              authorization: 'Bearer kh_live_valid_token_1234567890123456',
            },
            path: '/mcp',
            ip: '127.0.0.1',
          },
          setHeader,
        ),
      );
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(HttpException);
    expect((thrown as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
    expect(apiKeys.authenticate).not.toHaveBeenCalled();
  });

  it('attaches apiKeyContext and organizationContext on valid API key', async () => {
    const authContext = {
      kind: 'organization' as const,
      apiKeyId: 'key-1',
      organizationId: 'org-1',
      createdById: 'user-1',
      keyPrefix: 'kh_live_abcdefgh',
    };
    const apiKeys = { authenticate: vi.fn().mockResolvedValue(authContext) };
    const audit = { record: vi.fn() };
    const guard = new ApiKeyGuard(
      apiKeys as unknown as ApiKeysService,
      { authenticate: vi.fn() } as unknown as UserApiKeysService,
      audit as unknown as SecurityAuditService,
      createRateLimitStore(),
    );

    const request: Partial<ApiKeyAuthenticatedRequest> = {
      headers: { authorization: 'Bearer kh_live_valid_token_1234567890123456' },
      path: '/mcp',
      ip: '127.0.0.1',
    };

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(request.apiKeyContext).toEqual(authContext);
    expect(request.organizationContext).toEqual({ organizationId: 'org-1' });
  });

  it('routes personal keys to the user key service without binding an organization', async () => {
    const authContext = {
      kind: 'user' as const,
      apiKeyId: 'key-2',
      userId: 'user-1',
      keyPrefix: 'kh_user_abcdefgh',
    };
    const apiKeys = { authenticate: vi.fn() };
    const userApiKeys = {
      authenticate: vi.fn().mockResolvedValue(authContext),
    };
    const guard = new ApiKeyGuard(
      apiKeys as unknown as ApiKeysService,
      userApiKeys as unknown as UserApiKeysService,
      { record: vi.fn() } as unknown as SecurityAuditService,
      createRateLimitStore(),
    );

    const request: Partial<ApiKeyAuthenticatedRequest> = {
      headers: { authorization: 'Bearer kh_user_valid_token_1234567890123456' },
      path: '/mcp',
      ip: '127.0.0.1',
    };

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(apiKeys.authenticate).not.toHaveBeenCalled();
    expect(request.apiKeyContext).toEqual(authContext);
    expect(request.organizationContext).toBeUndefined();
  });
});
