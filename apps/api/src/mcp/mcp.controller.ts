import {
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Response } from 'express';
import { AnswersService } from '../answers/answers.service.js';
import {
  ApiKeyGuard,
  requireApiKeyContext,
  type ApiKeyAuthenticatedRequest,
} from '../api-keys/api-key.guard.js';
import { SecurityAuditService } from '../audit/security-audit.service.js';
import { SkipCsrf } from '../auth/csrf.guard.js';
import { CollectionsService } from '../collections/collections.service.js';
import { DocumentsService } from '../documents/documents.service.js';
import { RateLimitConfig } from '../rate-limit/rate-limit.config.js';
import { RateLimit, RateLimitGuard } from '../rate-limit/rate-limit.guard.js';
import {
  RATE_LIMIT_STORE,
  type RateLimitStore,
} from '../rate-limit/rate-limit.store.js';
import { SearchService } from '../search/search.service.js';
import { McpOrganizationAccessFactory } from './mcp-organization-access.js';
import { createKnowledgeHubMcpServer } from './mcp.server.js';

@Controller('mcp')
export class McpController {
  constructor(
    private readonly collections: CollectionsService,
    private readonly documents: DocumentsService,
    private readonly search: SearchService,
    private readonly answers: AnswersService,
    private readonly rateLimitConfig: RateLimitConfig,
    @Inject(RATE_LIMIT_STORE) private readonly rateLimitStore: RateLimitStore,
    private readonly audit: SecurityAuditService,
    private readonly organizationAccess: McpOrganizationAccessFactory,
  ) {}

  @Post()
  @SkipCsrf()
  @UseGuards(ApiKeyGuard, RateLimitGuard)
  @RateLimit('search')
  async handlePost(
    @Req() request: ApiKeyAuthenticatedRequest,
    @Res() response: Response,
  ): Promise<void> {
    if (Array.isArray(request.body)) {
      response.status(HttpStatus.BAD_REQUEST).json({
        jsonrpc: '2.0',
        error: {
          code: -32600,
          message: 'Batch JSON-RPC requests are not supported.',
        },
        id: null,
      });
      return;
    }

    const access = this.organizationAccess.forContext(
      requireApiKeyContext(request),
      (organizationId) =>
        this.enforceTenantRateLimit('search', organizationId, request.ip),
    );
    const server = createKnowledgeHubMcpServer(access, {
      collections: this.collections,
      documents: this.documents,
      search: this.search,
      answers: this.answers,
      enforceAnswerRateLimit: (organizationId) =>
        this.enforceTenantRateLimit('answerTenant', organizationId, request.ip),
    });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    response.on('close', () => {
      void transport.close();
      void server.close();
    });

    await server.connect(transport);
    await transport.handleRequest(request, response, request.body);
  }

  private async enforceTenantRateLimit(
    budgetName: 'search' | 'answerTenant',
    organizationId: string,
    ip: string | undefined,
  ): Promise<void> {
    const budget = this.rateLimitConfig.budget(budgetName);
    const { count } = await this.rateLimitStore.hit(
      `${budgetName}:tenant:${organizationId}`,
      budget.windowMs,
    );
    if (count > budget.limit) {
      this.audit.record('rate_limit.exceeded', {
        budget: budgetName,
        scope: budget.scope,
        ip,
        organizationId,
      });
      throw new HttpException(
        budgetName === 'answerTenant'
          ? 'Too many answer requests for this organization. Please try again shortly.'
          : 'Too many requests for this organization. Please try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  @Get()
  handleGet(@Res() response: Response): void {
    response.setHeader('Allow', 'POST');
    response.status(HttpStatus.METHOD_NOT_ALLOWED).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message:
          'Method not allowed. Use POST /mcp for stateless MCP requests.',
      },
      id: null,
    });
  }

  @Delete()
  @SkipCsrf()
  handleDelete(@Res() response: Response): void {
    response.setHeader('Allow', 'POST');
    response.status(HttpStatus.METHOD_NOT_ALLOWED).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message:
          'Method not allowed. Sessions are stateless on this MCP endpoint.',
      },
      id: null,
    });
  }
}
