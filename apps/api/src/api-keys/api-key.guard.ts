import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { SecurityAuditService } from '../audit/security-audit.service.js';
import { extractBearerToken } from '../auth/authorization.js';
import {
  RATE_LIMIT_STORE,
  type RateLimitStore,
} from '../rate-limit/rate-limit.store.js';
import type { ApiKeyAuthContext } from './api-key-auth-context.js';
import { USER_API_KEY_PREFIX } from './api-key.crypto.js';
import { ApiKeysService } from './api-keys.service.js';
import { UserApiKeysService } from './user-api-keys.service.js';

const API_KEY_AUTH_IP_LIMIT = 120;
const API_KEY_AUTH_IP_WINDOW_MS = 60_000;

export type ApiKeyAuthenticatedRequest = Request & {
  apiKeyContext?: ApiKeyAuthContext;
  organizationContext?: {
    organizationId: string;
  };
};

export function requireApiKeyContext(
  request: ApiKeyAuthenticatedRequest,
): ApiKeyAuthContext {
  if (!request.apiKeyContext) {
    throw new UnauthorizedException('API key authentication is required');
  }
  return request.apiKeyContext;
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly apiKeys: ApiKeysService,
    private readonly userApiKeys: UserApiKeysService,
    private readonly audit: SecurityAuditService,
    @Inject(RATE_LIMIT_STORE) private readonly rateLimitStore: RateLimitStore,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<ApiKeyAuthenticatedRequest>();

    if (request.ip) {
      const { count, resetAtMs } = await this.rateLimitStore.hit(
        `apiKeyAuth:ip:${request.ip}`,
        API_KEY_AUTH_IP_WINDOW_MS,
      );
      if (count > API_KEY_AUTH_IP_LIMIT) {
        this.audit.record('rate_limit.exceeded', {
          budget: 'apiKeyAuthIp',
          scope: 'ip',
          ip: request.ip,
          path: request.path,
        });
        const response = context.switchToHttp().getResponse<Response>();
        const retryAfter = Math.max(
          1,
          Math.ceil((resetAtMs - Date.now()) / 1000),
        );
        response.setHeader('Retry-After', String(retryAfter));
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            message: 'Too many requests',
            error: 'Too Many Requests',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const token = extractBearerToken(request.headers.authorization);

    if (!token) {
      this.audit.record('api_key.auth_failed', {
        reason: 'missing_token',
        path: request.path,
        ip: request.ip,
      });
      throw new UnauthorizedException('Missing Bearer API key');
    }

    const authContext = await this.authenticate(token);
    if (!authContext) {
      this.audit.record('api_key.auth_failed', {
        reason: 'invalid_or_revoked',
        path: request.path,
        ip: request.ip,
      });
      throw new UnauthorizedException('Invalid, expired, or revoked API key');
    }

    request.apiKeyContext = authContext;
    if (authContext.kind === 'organization') {
      request.organizationContext = {
        organizationId: authContext.organizationId,
      };
    }

    return true;
  }

  private authenticate(token: string): Promise<ApiKeyAuthContext | null> {
    return token.startsWith(USER_API_KEY_PREFIX)
      ? this.userApiKeys.authenticate(token)
      : this.apiKeys.authenticate(token);
  }
}
