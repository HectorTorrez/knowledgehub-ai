import { Module } from '@nestjs/common';
import { AnswersModule } from '../answers/answers.module.js';
import { ApiKeysModule } from '../api-keys/api-keys.module.js';
import { CollectionsModule } from '../collections/collections.module.js';
import { DocumentsModule } from '../documents/documents.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';
import { SearchModule } from '../search/search.module.js';
import { McpOrganizationAccessFactory } from './mcp-organization-access.js';
import { McpController } from './mcp.controller.js';

@Module({
  imports: [
    ApiKeysModule,
    CollectionsModule,
    DocumentsModule,
    SearchModule,
    AnswersModule,
    RateLimitModule,
    PrismaModule,
  ],
  controllers: [McpController],
  providers: [McpOrganizationAccessFactory],
})
export class McpModule {}
