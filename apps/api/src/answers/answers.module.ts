import {
  EmbeddingsModule,
  QUERY_CACHE,
} from '../embeddings/embeddings.module.js';
import type { QueryCache } from '../embeddings/query-cache.js';
import { CachedQueryRewriter } from './cached-query-rewriter.js';
import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { AggregationModule } from '../aggregation/aggregation.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { FactsModule } from '../facts/facts.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { RetrievalModule } from '../retrieval/retrieval.module.js';
import { AnswerConfig } from './answer.config.js';
import {
  ANSWER_PROVIDER,
  type AnswerProvider,
} from './answer-provider.port.js';
import { AnswersController } from './answers.controller.js';
import { AnswersService } from './answers.service.js';
import { ConversationsController } from './conversations.controller.js';
import { ConversationsService } from './conversations.service.js';
import { RERANKER } from './reranker.port.js';
import { OpenAiReranker } from './openai-reranker.js';
import { QUERY_REWRITER } from './query-rewriter.port.js';
import { OpenAiQueryRewriter } from './openai-query-rewriter.js';
import { OpenAiAnswerProvider } from './openai-answer-provider.js';
import { OpenAiQuestionSuggester } from './openai-question-suggester.js';
import {
  QUESTION_SUGGESTER,
  type QuestionSuggester,
} from './question-suggester.port.js';
import { QuestionSuggestionsController } from './question-suggestions.controller.js';
import { QuestionSuggestionsService } from './question-suggestions.service.js';

@Module({
  imports: [
    ActivityModule,
    AuthModule,
    OrganizationsModule,
    RetrievalModule,
    EmbeddingsModule,
    AggregationModule,
    FactsModule,
  ],
  controllers: [
    AnswersController,
    ConversationsController,
    QuestionSuggestionsController,
  ],
  providers: [
    AnswerConfig,
    {
      provide: RERANKER,
      inject: [AnswerConfig],
      useFactory: (config: AnswerConfig) =>
        new OpenAiReranker({
          apiKey: config.apiKey,
          model: config.rerankModel,
          timeoutMs: config.timeoutMs,
          baseUrl: config.baseUrl,
        }),
    },
    {
      provide: QUERY_REWRITER,
      inject: [AnswerConfig, QUERY_CACHE],
      useFactory: (config: AnswerConfig, cache: QueryCache) =>
        new CachedQueryRewriter(
          new OpenAiQueryRewriter({
            apiKey: config.apiKey,
            model: config.queryRewriteModel,
            timeoutMs: config.timeoutMs,
            baseUrl: config.baseUrl,
          }),
          cache,
          config.queryRewriteModel,
        ),
    },
    AnswersService,
    ConversationsService,
    QuestionSuggestionsService,
    {
      provide: QUESTION_SUGGESTER,
      inject: [AnswerConfig],
      useFactory: (config: AnswerConfig): QuestionSuggester =>
        new OpenAiQuestionSuggester({
          apiKey: config.apiKey,
          model: config.queryRewriteModel,
          timeoutMs: config.timeoutMs,
          baseUrl: config.baseUrl,
        }),
    },
    {
      provide: ANSWER_PROVIDER,
      inject: [AnswerConfig],
      useFactory: (config: AnswerConfig): AnswerProvider =>
        new OpenAiAnswerProvider({
          apiKey: config.apiKey,
          model: config.model,
          timeoutMs: config.timeoutMs,
          baseUrl: config.baseUrl,
        }),
    },
  ],
  exports: [ANSWER_PROVIDER, AnswerConfig, AnswersService],
})
export class AnswersModule {}
