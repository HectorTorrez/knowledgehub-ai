import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { DEMO_ACCOUNT_EMAIL } from '../auth/demo-account.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const DEMO_CONTENT_RETENTION_MS = 8 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

export interface DemoCleanupResult {
  conversations: number;
  answers: number;
  documents: number;
}

const NOTHING_REMOVED: DemoCleanupResult = {
  conversations: 0,
  answers: 0,
  documents: 0,
};

@Injectable()
export class DemoCleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DemoCleanupService.name);
  private timer: NodeJS.Timeout | null = null;
  private currentRun: Promise<void> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    this.trigger();
    this.timer = setInterval(() => this.trigger(), CLEANUP_INTERVAL_MS);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    await this.currentRun;
  }

  async removeExpiredContent(now: Date): Promise<DemoCleanupResult> {
    const demo = await this.prisma.unscoped.user.findUnique({
      where: { email: DEMO_ACCOUNT_EMAIL },
      select: { id: true },
    });

    if (!demo) {
      return NOTHING_REMOVED;
    }

    const createdAt = {
      lt: new Date(now.getTime() - DEMO_CONTENT_RETENTION_MS),
    };
    const [conversations, answers, documents] =
      await this.prisma.unscoped.$transaction([
        this.prisma.unscoped.conversation.deleteMany({
          where: { createdById: demo.id, createdAt },
        }),
        this.prisma.unscoped.answer.deleteMany({
          where: { askedById: demo.id, createdAt },
        }),
        this.prisma.unscoped.document.deleteMany({
          where: { uploadedById: demo.id, isSample: false, createdAt },
        }),
      ]);

    return {
      conversations: conversations.count,
      answers: answers.count,
      documents: documents.count,
    };
  }

  private trigger(): void {
    if (this.currentRun) {
      return;
    }

    this.currentRun = this.removeExpiredContent(new Date())
      .then(
        (removed) => {
          if (removed.conversations + removed.answers + removed.documents > 0) {
            this.logger.log(
              `Removed expired demo content: ${removed.documents} documents, ${removed.conversations} conversations, ${removed.answers} answers`,
            );
          }
        },
        (error: unknown) => {
          this.logger.error('Demo content cleanup failed', error);
        },
      )
      .finally(() => {
        this.currentRun = null;
      });
  }
}
