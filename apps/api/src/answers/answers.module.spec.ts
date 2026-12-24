import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateEnv } from '../config/env.validation.js';
import { SecurityAuditModule } from '../audit/security-audit.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';
import { AnswerConfig } from './answer.config.js';
import { ANSWER_PROVIDER } from './answer-provider.port.js';
import { AnswersModule } from './answers.module.js';
import { OpenAiAnswerProvider } from './openai-answer-provider.js';

describe('AnswersModule wiring', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('resolves the provider token to the OpenAI adapter', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://user:pass@127.0.0.1:5432/db');

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validate: validateEnv,
        }),
        PrismaModule,
        SecurityAuditModule,
        RateLimitModule,
        AnswersModule,
      ],
    }).compile();

    expect(moduleRef.get(ANSWER_PROVIDER)).toBeInstanceOf(OpenAiAnswerProvider);
    expect(moduleRef.get(AnswerConfig).model).toBe('gpt-6-luna');
  });
});
