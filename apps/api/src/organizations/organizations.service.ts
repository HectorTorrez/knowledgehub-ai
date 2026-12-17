import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {
  AddMemberResponse,
  MemberListResponse,
  OrganizationDetailResponse,
  OrganizationListResponse,
  OrganizationMember,
  OrganizationRole,
  OrganizationSummary,
  UpdateMemberRoleResponse,
} from '@knowledgehub/shared-types';
import { requireCapability } from './require-owner.js';
import { capabilitiesFor, canManageRole } from './permissions.js';
export { requireOwner } from './require-owner.js';
import { ActivityService } from '../activity/activity.service.js';
import { MembershipRole, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isTransientTransactionFailure } from '../prisma/transient-transaction-errors.js';
import { normalizeEmail } from '../users/email.js';
import { listCursorFilter, toListPage } from '../common/list-cursor.js';
import type { ListMembersInput } from '../common/list-page.schema.js';
import type { AddMemberInput } from './dto/add-member.schema.js';
import type { CreateOrganizationInput } from './dto/create-organization.schema.js';
import type { UpdateMemberRoleInput } from './dto/update-member-role.schema.js';
import type { UpdateOrganizationInput } from './dto/update-organization.schema.js';
import type {
  AuthorizedOrganization,
  OrganizationContext,
} from './organization-context.js';

const MEMBERSHIP_USER_ORGANIZATION_CONSTRAINT =
  'Membership_userId_organizationId_key';

const ORGANIZATION_LOCK_TIMEOUT = '1000ms';

/**
 * READ COMMITTED is PostgreSQL's default and is what the organization-row lock
 * protocol relies on: a `FOR UPDATE` that blocks behind another transaction
 * re-reads the committed row (and, for later statements, the committed
 * memberships) once the lock is released.
 */
const MEMBERSHIP_MUTATION_TRANSACTION = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
  maxWait: 2_000,
  timeout: 5_000,
} as const;

const MEMBER_PROJECTION = {
  id: true,
  role: true,
  createdAt: true,
  user: {
    select: { id: true, email: true, firstName: true, lastName: true },
  },
} as const;

/**
 * Raw SQL is required because Prisma exposes no typed `SELECT ... FOR UPDATE`
 * API.
 */
export async function lockOrganization(
  tx: Prisma.TransactionClient,
  organizationId: string,
): Promise<void> {
  await tx.$queryRaw`
    SELECT set_config('lock_timeout', ${ORGANIZATION_LOCK_TIMEOUT}, true)
  `;

  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE
  `;

  if (locked.length === 0) {
    throw new NotFoundException('Organization not found');
  }
}

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  private runMembershipTransaction<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma
      .$transaction(work, MEMBERSHIP_MUTATION_TRANSACTION)
      .catch((error: unknown) => {
        if (isTransientTransactionFailure(error)) {
          throw new ServiceUnavailableException(
            'The organization is temporarily unavailable; retry the request.',
          );
        }
        throw error;
      });
  }

  async create(
    userId: string,
    input: CreateOrganizationInput,
  ): Promise<OrganizationDetailResponse> {
    const { organization, role } = await this.prisma.$transaction(
      async (tx) => {
        const organization = await tx.organization.create({
          data: { name: input.name },
        });

        const membership = await tx.membership.create({
          data: {
            userId,
            organizationId: organization.id,
            role: MembershipRole.OWNER,
          },
        });

        return { organization, role: membership.role };
      },
    );

    return { organization: toOrganizationSummary(organization, role) };
  }

  async listForUser(userId: string): Promise<OrganizationListResponse> {
    const memberships = await this.prisma.membership.findMany({
      where: { userId },
      include: { organization: true },
      orderBy: [
        { organization: { createdAt: 'asc' } },
        { organizationId: 'asc' },
      ],
    });

    return {
      organizations: memberships.map((membership) =>
        toOrganizationSummary(membership.organization, membership.role),
      ),
    };
  }

  async getDetail(
    context: OrganizationContext,
  ): Promise<OrganizationDetailResponse> {
    return {
      organization: toOrganizationSummary(context.organization, context.role),
    };
  }

  async updateName(
    context: OrganizationContext,
    input: UpdateOrganizationInput,
  ): Promise<OrganizationDetailResponse> {
    const organization = await this.runMembershipTransaction(async (tx) => {
      await lockOrganization(tx, context.organizationId);
      await requireCapability(
        tx,
        context,
        'organization.manage',
        'rename the organization',
      );

      const previous = await tx.organization.findUniqueOrThrow({
        where: { id: context.organizationId },
        select: { name: true },
      });
      const organization = await tx.organization.update({
        where: { id: context.organizationId },
        data: { name: input.name },
      });
      await this.activity.record(tx, {
        organizationId: context.organizationId,
        actorId: context.userId,
        action: 'ORGANIZATION_RENAMED',
        targetType: 'organization',
        targetId: context.organizationId,
        metadata: { from: previous.name, to: organization.name },
      });
      return organization;
    });

    return {
      organization: toOrganizationSummary(organization, context.role),
    };
  }

  async deleteOrganization(context: OrganizationContext): Promise<void> {
    await this.runMembershipTransaction(async (tx) => {
      await lockOrganization(tx, context.organizationId);
      await requireCapability(
        tx,
        context,
        'organization.delete',
        'delete the organization',
      );

      await tx.organization.delete({ where: { id: context.organizationId } });
    });
  }

  async leave(context: OrganizationContext): Promise<void> {
    await this.runMembershipTransaction(async (tx) => {
      await lockOrganization(tx, context.organizationId);

      const membership = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: context.userId,
            organizationId: context.organizationId,
          },
        },
        select: { role: true },
      });

      if (!membership) {
        throw new NotFoundException(
          'You are not a member of this organization',
        );
      }

      if (membership.role === MembershipRole.OWNER) {
        const ownerCount = await tx.membership.count({
          where: {
            organizationId: context.organizationId,
            role: MembershipRole.OWNER,
          },
        });

        if (ownerCount <= 1) {
          throw new ConflictException(
            'You are the last owner. Transfer ownership or delete the organization instead.',
          );
        }
      }

      await tx.membership.delete({
        where: {
          userId_organizationId: {
            userId: context.userId,
            organizationId: context.organizationId,
          },
        },
      });
      await this.activity.record(tx, {
        organizationId: context.organizationId,
        actorId: context.userId,
        action: 'MEMBER_LEFT',
        targetType: 'member',
        targetId: context.userId,
        metadata: {},
      });
    });
  }

  async listMembers(
    organizationId: string,
    input: ListMembersInput,
  ): Promise<MemberListResponse> {
    const memberships = await this.prisma.membership.findMany({
      where: {
        organizationId,
        ...(input.q ? { AND: memberSearchTerms(input.q) } : {}),
        ...(input.cursor ? listCursorFilter(input.cursor, 'asc') : {}),
      },
      select: MEMBER_PROJECTION,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: input.limit + 1,
    });
    const page = toListPage(memberships, input.limit);

    return {
      members: page.rows.map(toOrganizationMember),
      nextCursor: page.nextCursor,
    };
  }

  async addMember(
    context: OrganizationContext,
    input: AddMemberInput,
  ): Promise<AddMemberResponse> {
    const email = normalizeEmail(input.email);

    try {
      const member = await this.runMembershipTransaction(async (tx) => {
        await lockOrganization(tx, context.organizationId);
        await requireCapability(tx, context, 'members.manage', 'add members');

        const user = await tx.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            emailVerifiedAt: true,
          },
        });

        if (!user || user.emailVerifiedAt === null) {
          throw new NotFoundException(
            'No verified user found with this email address',
          );
        }

        const membership = await tx.membership.create({
          data: {
            userId: user.id,
            organizationId: context.organizationId,
            role: MembershipRole.MEMBER,
          },
          select: { role: true, createdAt: true },
        });

        await this.activity.record(tx, {
          organizationId: context.organizationId,
          actorId: context.userId,
          action: 'MEMBER_ADDED',
          targetType: 'member',
          targetId: user.id,
          metadata: { email: user.email, role: membership.role },
        });
        return toOrganizationMember({
          role: membership.role,
          createdAt: membership.createdAt,
          user,
        });
      });

      return { member };
    } catch (error) {
      if (isDuplicateMembershipViolation(error)) {
        throw new ConflictException(
          'User is already a member of this organization',
        );
      }
      throw error;
    }
  }

  async updateMemberRole(
    context: OrganizationContext,
    targetUserId: string,
    input: UpdateMemberRoleInput,
  ): Promise<UpdateMemberRoleResponse> {
    const member = await this.runMembershipTransaction(async (tx) => {
      await lockOrganization(tx, context.organizationId);
      const actorRole = await requireCapability(
        tx,
        context,
        'members.manage',
        'change member roles',
      );

      const target = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: targetUserId,
            organizationId: context.organizationId,
          },
        },
        select: MEMBER_PROJECTION,
      });

      if (!target) {
        throw new NotFoundException('Member not found');
      }

      if (
        !canManageRole(actorRole, target.role) ||
        !canManageRole(actorRole, input.role)
      )
        throw new ForbiddenException('Cannot manage this role');

      if (target.role === input.role) {
        return toOrganizationMember(target);
      }

      if (
        target.role === MembershipRole.OWNER &&
        input.role !== MembershipRole.OWNER
      ) {
        const ownerCount = await tx.membership.count({
          where: {
            organizationId: context.organizationId,
            role: MembershipRole.OWNER,
          },
        });

        if (ownerCount <= 1) {
          throw new ConflictException(
            'Organization must have at least one owner',
          );
        }
      }

      const updated = await tx.membership.update({
        where: {
          userId_organizationId: {
            userId: targetUserId,
            organizationId: context.organizationId,
          },
        },
        data: { role: input.role },
        select: MEMBER_PROJECTION,
      });

      await this.activity.record(tx, {
        organizationId: context.organizationId,
        actorId: context.userId,
        action: 'MEMBER_ROLE_CHANGED',
        targetType: 'member',
        targetId: targetUserId,
        metadata: {
          email: target.user.email,
          from: target.role,
          to: updated.role,
        },
      });
      return toOrganizationMember(updated);
    });

    return { member };
  }

  async removeMember(
    context: OrganizationContext,
    targetUserId: string,
  ): Promise<void> {
    await this.runMembershipTransaction(async (tx) => {
      await lockOrganization(tx, context.organizationId);
      const actorRole = await requireCapability(
        tx,
        context,
        'members.manage',
        'remove members',
      );

      const target = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: targetUserId,
            organizationId: context.organizationId,
          },
        },
        select: { role: true, user: { select: { email: true } } },
      });

      if (!target) {
        throw new NotFoundException('Member not found');
      }

      if (!canManageRole(actorRole, target.role))
        throw new ForbiddenException('Cannot manage this role');

      if (target.role === MembershipRole.OWNER) {
        const ownerCount = await tx.membership.count({
          where: {
            organizationId: context.organizationId,
            role: MembershipRole.OWNER,
          },
        });

        if (ownerCount <= 1) {
          throw new ConflictException(
            'Organization must have at least one owner',
          );
        }
      }

      await tx.membership.delete({
        where: {
          userId_organizationId: {
            userId: targetUserId,
            organizationId: context.organizationId,
          },
        },
      });
      await this.activity.record(tx, {
        organizationId: context.organizationId,
        actorId: context.userId,
        action: 'MEMBER_REMOVED',
        targetType: 'member',
        targetId: targetUserId,
        metadata: { email: target.user.email },
      });
    });
  }
}

function toOrganizationSummary(
  organization: AuthorizedOrganization,
  role: OrganizationRole,
): OrganizationSummary {
  return {
    id: organization.id,
    name: organization.name,
    role,
    capabilities: [...capabilitiesFor(role)],
    createdAt: organization.createdAt.toISOString(),
    updatedAt: organization.updatedAt.toISOString(),
  };
}

interface MemberProjection {
  role: OrganizationRole;
  createdAt: Date;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
}

function memberSearchTerms(q: string): Prisma.MembershipWhereInput[] {
  return q
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => ({
      user: {
        OR: [
          { email: { contains: term, mode: 'insensitive' } },
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
        ],
      },
    }));
}

function toOrganizationMember(
  membership: MemberProjection,
): OrganizationMember {
  return {
    userId: membership.user.id,
    email: membership.user.email,
    firstName: membership.user.firstName,
    lastName: membership.user.lastName,
    role: membership.role,
    createdAt: membership.createdAt.toISOString(),
  };
}

/**
 * With `@prisma/adapter-pg` (this project) Prisma does not populate `target`;
 * the driver reports the violating table as `driverAdapterError.cause.table`
 * and the unique index as `driverAdapterError.cause.constraint.index`.
 */
interface UniqueViolationMeta {
  modelName?: string;
  target?: unknown;
  driverAdapterError?: {
    cause?: {
      table?: string;
      constraint?: { index?: string };
    };
  };
}

export function isDuplicateMembershipViolation(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }

  if (error.code !== 'P2002') {
    return false;
  }

  const meta = error.meta as UniqueViolationMeta | undefined;
  if (!meta) {
    return false;
  }

  const cause = meta.driverAdapterError?.cause;
  if (cause) {
    return (
      cause.table === 'Membership' &&
      cause.constraint?.index === MEMBERSHIP_USER_ORGANIZATION_CONSTRAINT
    );
  }

  if (meta.modelName !== 'Membership') {
    return false;
  }

  const target = Array.isArray(meta.target) ? meta.target.map(String) : [];
  return target.includes('userId') && target.includes('organizationId');
}
