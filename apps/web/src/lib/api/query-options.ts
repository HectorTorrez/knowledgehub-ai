import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from '@tanstack/react-query';
import { accountApi } from './account';
import { collectionsApi } from './collections';
import { documentsApi } from './documents';
import { getInsights } from './insights';
import { invitationsApi } from './invitations';
import { knowledgeGapsApi } from './knowledge-gaps';
import { organizationsApi } from './organizations';
import { queryKeys } from './query-keys';

export const accountSessionsQuery = () =>
  queryOptions({
    queryKey: queryKeys.account.sessions(),
    queryFn: () => accountApi.sessions(),
  });

export const organizationDetailQuery = (organizationId: string) =>
  queryOptions({
    queryKey: queryKeys.organizations.detail(organizationId),
    queryFn: () => organizationsApi.detail(organizationId),
  });

export const organizationUsageQuery = (organizationId: string) =>
  queryOptions({
    queryKey: queryKeys.organizations.usage(organizationId),
    queryFn: () => organizationsApi.usage(organizationId),
  });

export const organizationMemberPagesQuery = (organizationId: string) =>
  infiniteQueryOptions({
    queryKey: queryKeys.organizations.memberPages(organizationId),
    queryFn: ({ pageParam }) =>
      organizationsApi.members(organizationId, { cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

export const organizationInvitationPagesQuery = (organizationId: string) =>
  infiniteQueryOptions({
    queryKey: queryKeys.organizations.invitations.pages(organizationId),
    queryFn: ({ pageParam }) =>
      invitationsApi.list(organizationId, { cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

export const organizationCollectionsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: queryKeys.organizations.collections(organizationId),
    queryFn: () => collectionsApi.list(organizationId),
  });

export const organizationKnowledgeGapsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: queryKeys.organizations.knowledgeGaps(organizationId),
    queryFn: () => knowledgeGapsApi.list(organizationId),
  });

export const organizationInsightsQuery = (
  organizationId: string,
  days: number,
) =>
  queryOptions({
    queryKey: queryKeys.organizations.insights(organizationId, days),
    queryFn: () => getInsights(organizationId, days),
    placeholderData: keepPreviousData,
  });

export const documentVersionsQuery = (
  organizationId: string,
  documentId: string,
  generation?: number,
) =>
  queryOptions({
    queryKey: queryKeys.organizations.documents.versions(
      organizationId,
      documentId,
      generation,
    ),
    queryFn: () => documentsApi.versions(organizationId, documentId),
  });
