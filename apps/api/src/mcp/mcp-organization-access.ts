import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type {
  ApiKeyAuthContext,
  OrganizationApiKeyAuthContext,
  UserApiKeyAuthContext,
} from '../api-keys/api-key-auth-context.js';
import {
  can,
  type Capability,
  type PolicyRole,
} from '../organizations/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface McpOrganizationSummary {
  id: string;
  name: string;
  role: PolicyRole | null;
}

export interface McpOrganizationAccess {
  readonly acceptsOrganizationId: boolean;
  listOrganizations(): Promise<McpOrganizationSummary[]>;
  resolve(
    requestedOrganizationId: string | undefined,
    capability: Capability,
  ): Promise<string>;
}

export type TenantRateLimiter = (organizationId: string) => Promise<void>;

class OrganizationKeyAccess implements McpOrganizationAccess {
  readonly acceptsOrganizationId = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly context: OrganizationApiKeyAuthContext,
  ) {}

  async listOrganizations(): Promise<McpOrganizationSummary[]> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: this.context.organizationId },
      select: { id: true, name: true },
    });
    return organization ? [{ ...organization, role: null }] : [];
  }

  resolve(): Promise<string> {
    return Promise.resolve(this.context.organizationId);
  }
}

class UserKeyAccess implements McpOrganizationAccess {
  readonly acceptsOrganizationId = true;

  constructor(
    private readonly prisma: PrismaService,
    private readonly context: UserApiKeyAuthContext,
    private readonly rateLimitTenant: TenantRateLimiter,
  ) {}

  async listOrganizations(): Promise<McpOrganizationSummary[]> {
    const memberships = await this.prisma.membership.findMany({
      where: { userId: this.context.userId },
      select: {
        role: true,
        organization: { select: { id: true, name: true } },
      },
      orderBy: { organization: { name: 'asc' } },
    });
    return memberships.map(({ role, organization }) => ({
      ...organization,
      role,
    }));
  }

  async resolve(
    requestedOrganizationId: string | undefined,
    capability: Capability,
  ): Promise<string> {
    const organizationId =
      requestedOrganizationId ?? (await this.soleOrganizationId());

    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: this.context.userId, organizationId },
      },
      select: { role: true },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this organization');
    }
    if (!can(membership.role, capability)) {
      throw new ForbiddenException(
        'Your role in this organization does not allow this action',
      );
    }

    await this.rateLimitTenant(organizationId);
    return organizationId;
  }

  private async soleOrganizationId(): Promise<string> {
    const memberships = await this.prisma.membership.findMany({
      where: { userId: this.context.userId },
      select: { organizationId: true },
      take: 2,
    });

    if (memberships.length === 1) {
      return memberships[0].organizationId;
    }
    if (memberships.length === 0) {
      throw new ForbiddenException('You are not a member of any organization');
    }
    throw new BadRequestException(
      'organizationId is required because you belong to several organizations. Call list_organizations to choose one.',
    );
  }
}

@Injectable()
export class McpOrganizationAccessFactory {
  constructor(private readonly prisma: PrismaService) {}

  forContext(
    context: ApiKeyAuthContext,
    rateLimitTenant: TenantRateLimiter,
  ): McpOrganizationAccess {
    return context.kind === 'organization'
      ? new OrganizationKeyAccess(this.prisma, context)
      : new UserKeyAccess(this.prisma, context, rateLimitTenant);
  }
}
