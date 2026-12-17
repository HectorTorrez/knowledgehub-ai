import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type {
  CreateUserApiKeyResponse,
  UserApiKeyListResponse,
} from '@knowledgehub/shared-types';
import {
  SessionGuard,
  type AuthenticatedRequest,
} from '../auth/session.guard.js';
import { DemoAccountGuard } from '../auth/demo-account.guard.js';
import { ZodValidationPipe } from '../auth/zod-validation.pipe.js';
import {
  listPageSchema,
  type ListPageInput,
} from '../common/list-page.schema.js';
import {
  createApiKeySchema,
  type CreateApiKeyInput,
} from './dto/create-api-key.schema.js';
import { UserApiKeysService } from './user-api-keys.service.js';

function requireUserId(request: AuthenticatedRequest): string {
  if (!request.auth) {
    throw new UnauthorizedException();
  }
  return request.auth.userId;
}

@Controller('auth/api-keys')
@UseGuards(SessionGuard, DemoAccountGuard)
export class UserApiKeysController {
  constructor(private readonly apiKeys: UserApiKeysService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listPageSchema)) query: ListPageInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<UserApiKeyListResponse> {
    return this.apiKeys.list(requireUserId(request), query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body(new ZodValidationPipe(createApiKeySchema)) body: CreateApiKeyInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<CreateUserApiKeyResponse> {
    return this.apiKeys.create(requireUserId(request), body);
  }

  @Delete(':apiKeyId')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @Param('apiKeyId', ParseUUIDPipe) apiKeyId: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    return this.apiKeys.revoke(requireUserId(request), apiKeyId);
  }
}
