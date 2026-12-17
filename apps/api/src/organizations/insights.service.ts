import { Injectable } from '@nestjs/common';
import type { KnowledgeInsightsResponse } from '@knowledgehub/shared-types';
import { readableAnswerWhere } from '../answers/conversation-policy.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { OrganizationContext } from './organization-context.js';
import { assertCapability } from './require-owner.js';

@Injectable()
export class InsightsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(
    context: OrganizationContext,
    days: number,
  ): Promise<KnowledgeInsightsResponse> {
    assertCapability(context, 'insights.view', 'view insights');
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const answerWhere = {
      organizationId: context.organizationId,
      createdAt: { gte: since },
    };
    const feedbackWhere = {
      answer: { organizationId: context.organizationId },
      createdAt: { gte: since },
    };
    const readable = readableAnswerWhere(context.userId);
    const [answerStatusCounts, feedbackValueCounts, unanswered, negative] =
      await Promise.all([
        this.prisma.answer.groupBy({
          by: ['status'],
          where: answerWhere,
          _count: { _all: true },
        }),
        this.prisma.answerFeedback.groupBy({
          by: ['value'],
          where: feedbackWhere,
          _count: { _all: true },
        }),
        this.prisma.answer.findMany({
          where: {
            ...answerWhere,
            status: 'insufficient_evidence',
            AND: [readable],
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            question: true,
            createdAt: true,
            conversationId: true,
          },
        }),
        this.prisma.answerFeedback.findMany({
          where: {
            createdAt: feedbackWhere.createdAt,
            value: 'DOWN',
            answer: {
              organizationId: context.organizationId,
              AND: [readable],
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            answerId: true,
            comment: true,
            createdAt: true,
            answer: { select: { question: true } },
          },
        }),
      ]);
    const answered =
      answerStatusCounts.find((row) => row.status === 'answered')?._count
        ._all ?? 0;
    const insufficientEvidence =
      answerStatusCounts.find((row) => row.status === 'insufficient_evidence')
        ?._count._all ?? 0;
    const questionsAsked = answerStatusCounts.reduce(
      (sum, row) => sum + row._count._all,
      0,
    );
    const helpfulFeedback =
      feedbackValueCounts.find((row) => row.value === 'UP')?._count._all ?? 0;
    const unhelpfulFeedback =
      feedbackValueCounts.find((row) => row.value === 'DOWN')?._count._all ?? 0;
    return {
      totals: {
        questionsAsked,
        answered,
        insufficientEvidence,
        helpfulFeedback,
        unhelpfulFeedback,
      },
      unansweredQuestions: unanswered.map((a) => ({
        answerId: a.id,
        question: a.question,
        askedAt: a.createdAt.toISOString(),
        conversationId: a.conversationId,
      })),
      negativeFeedback: negative.map((f) => ({
        answerId: f.answerId,
        question: f.answer.question,
        comment: f.comment,
        createdAt: f.createdAt.toISOString(),
      })),
    };
  }
}
