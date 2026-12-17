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
  UseGuards,
} from '@nestjs/common';
import type {
  CreateOrganizationApiKeyResponse,
  OrganizationApiKeyListResponse,
} from '@knowledgehub/shared-types';
import { SessionGuard } from '../auth/session.guard.js';
import { ZodValidationPipe } from '../auth/zod-validation.pipe.js';
import {
  listPageSchema,
  type ListPageInput,
} from '../common/list-page.schema.js';
import {
  requireOrganizationContext,
  type OrganizationRequest,
} from '../organizations/organization-context.js';
import { OrganizationMembershipGuard } from '../organizations/organization-membership.guard.js';
import { ApiKeysService } from './api-keys.service.js';
import {
  createApiKeySchema,
  type CreateApiKeyInput,
} from './dto/create-api-key.schema.js';

@Controller('organizations/:organizationId/api-keys')
@UseGuards(SessionGuard, OrganizationMembershipGuard)
export class ApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listPageSchema)) query: ListPageInput,
    @Req() request: OrganizationRequest,
  ): Promise<OrganizationApiKeyListResponse> {
    return this.apiKeys.list(requireOrganizationContext(request), query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body(new ZodValidationPipe(createApiKeySchema)) body: CreateApiKeyInput,
    @Req() request: OrganizationRequest,
  ): Promise<CreateOrganizationApiKeyResponse> {
    return this.apiKeys.create(requireOrganizationContext(request), body);
  }

  @Delete(':apiKeyId')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @Param('apiKeyId', ParseUUIDPipe) apiKeyId: string,
    @Req() request: OrganizationRequest,
  ): Promise<void> {
    return this.apiKeys.revoke(requireOrganizationContext(request), apiKeyId);
  }
}
