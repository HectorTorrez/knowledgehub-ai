import { Module } from '@nestjs/common';
import { CollectionsModule } from './collections/collections.module.js';
import { ConfigModule } from '@nestjs/config';
import { AggregationModule } from './aggregation/aggregation.module.js';
import { AnswersModule } from './answers/answers.module.js';
import { ApiKeysModule } from './api-keys/api-keys.module.js';
import { SecurityAuditModule } from './audit/security-audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv } from './config/env.validation.js';
import { DemoModule } from './demo/demo.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { EmailModule } from './email/email.module.js';
import { EmbeddingsModule } from './embeddings/embeddings.module.js';
import { HealthModule } from './health/health.module.js';
import { McpModule } from './mcp/mcp.module.js';
import { MetricsModule } from './metrics/metrics.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProcessingModule } from './processing/processing.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { RetrievalModule } from './retrieval/retrieval.module.js';
import { SearchModule } from './search/search.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    SecurityAuditModule,
    PrismaModule,
    HealthModule,
    AuthModule,
    OrganizationsModule,
    DocumentsModule,
    CollectionsModule,
    ProcessingModule,
    RateLimitModule,
    EmailModule,
    EmbeddingsModule,
    RetrievalModule,
    SearchModule,
    AnswersModule,
    AggregationModule,
    MetricsModule,
    ApiKeysModule,
    McpModule,
    DemoModule,
  ],
})
export class AppModule {}
