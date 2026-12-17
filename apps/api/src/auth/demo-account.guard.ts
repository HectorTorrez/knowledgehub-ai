import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { isDemoAccountEmail } from './demo-account.js';
import type { AuthenticatedRequest } from './session.guard.js';

export const DEMO_ACCOUNT_FORBIDDEN_MESSAGE =
  'This action is disabled for the shared demo account';

@Injectable()
export class DemoAccountGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.auth?.userId;

    if (!userId) {
      throw new UnauthorizedException('Authentication required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    if (isDemoAccountEmail(user.email)) {
      throw new ForbiddenException(DEMO_ACCOUNT_FORBIDDEN_MESSAGE);
    }

    return true;
  }
}
