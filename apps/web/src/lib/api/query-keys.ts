import type { DocumentStatus } from '@knowledgehub/shared-types';

interface DocumentListFilters {
  q?: string;
  status?: DocumentStatus;
  order?: 'createdAt_desc' | 'createdAt_asc';
  collectionId?: string;
}

function documentsListKey(
  organizationId: string,
  filters: DocumentListFilters,
) {
  const base = ['organizations', organizationId, 'documents', 'list'] as const;

  if (Object.values(filters).every((value) => value === undefined)) {
    return base;
  }

  return [
    ...base,
    filters.q ?? '',
    filters.status ?? '',
    filters.order ?? 'createdAt_desc',
    filters.collectionId ?? '',
  ] as const;
}

export const queryKeys = {
  account: {
    all: ['account'] as const,
    sessions: () => ['account', 'sessions'] as const,
    apiKeys: () => ['account', 'api-keys'] as const,
  },
  invitationPreview: (token: string) =>
    ['invitations', 'preview', token] as const,
  organizations: {
    all: ['organizations'] as const,
    list: () => ['organizations', 'list'] as const,
    detail: (organizationId: string) =>
      ['organizations', organizationId, 'detail'] as const,
    members: (organizationId: string) =>
      ['organizations', organizationId, 'members'] as const,
    memberPages: (organizationId: string) =>
      ['organizations', organizationId, 'members', 'pages'] as const,
    memberSearch: (organizationId: string, q: string) =>
      ['organizations', organizationId, 'members', 'search', q] as const,
    usage: (organizationId: string) =>
      ['organizations', organizationId, 'usage'] as const,
    insights: (organizationId: string, days: number) =>
      ['organizations', organizationId, 'insights', days] as const,
    knowledgeGaps: (organizationId: string) =>
      ['organizations', organizationId, 'knowledge-gaps'] as const,
    activity: {
      all: (organizationId: string) =>
        ['organizations', organizationId, 'activity'] as const,
      feed: (organizationId: string, limit: number) =>
        ['organizations', organizationId, 'activity', 'feed', limit] as const,
      auditLog: (
        organizationId: string,
        filters: { action: string; actorId: string; from: string; to: string },
      ) =>
        [
          'organizations',
          organizationId,
          'activity',
          'audit-log',
          filters.action,
          filters.actorId,
          filters.from,
          filters.to,
        ] as const,
    },
    invitations: {
      list: (organizationId: string) =>
        ['organizations', organizationId, 'invitations', 'list'] as const,
      pages: (organizationId: string) =>
        [
          'organizations',
          organizationId,
          'invitations',
          'list',
          'pages',
        ] as const,
      first: (organizationId: string) =>
        [
          'organizations',
          organizationId,
          'invitations',
          'list',
          'first',
        ] as const,
    },
    collections: (organizationId: string) =>
      ['organizations', organizationId, 'collections'] as const,
    apiKeys: (organizationId: string) =>
      ['organizations', organizationId, 'api-keys'] as const,
    documents: {
      all: (organizationId: string) =>
        ['organizations', organizationId, 'documents'] as const,
      list: (organizationId: string, filters: DocumentListFilters = {}) =>
        documentsListKey(organizationId, filters),
      ready: (organizationId: string) =>
        [
          'organizations',
          organizationId,
          'documents',
          'list',
          'ready',
        ] as const,
      recent: (organizationId: string, limit: number) =>
        [
          'organizations',
          organizationId,
          'documents',
          'list',
          'recent',
          limit,
        ] as const,
      onboarding: (organizationId: string, readyOnly = false) =>
        [
          'organizations',
          organizationId,
          'documents',
          'list',
          readyOnly ? 'onboarding-ready' : 'onboarding',
        ] as const,
      palette: (organizationId: string, q: string) =>
        ['organizations', organizationId, 'documents', 'palette', q] as const,
      gapOptions: (organizationId: string) =>
        ['organizations', organizationId, 'documents', 'gap-options'] as const,
      detail: (organizationId: string, documentId: string) =>
        [
          'organizations',
          organizationId,
          'documents',
          'detail',
          documentId,
        ] as const,
      versions: (
        organizationId: string,
        documentId: string,
        generation?: number,
      ) =>
        generation === undefined
          ? ([
              'organizations',
              organizationId,
              'documents',
              'versions',
              documentId,
            ] as const)
          : ([
              'organizations',
              organizationId,
              'documents',
              'versions',
              documentId,
              generation,
            ] as const),
      download: (
        organizationId: string,
        documentId: string,
        generation?: number,
      ) =>
        generation === undefined
          ? ([
              'organizations',
              organizationId,
              'documents',
              'download',
              documentId,
            ] as const)
          : ([
              'organizations',
              organizationId,
              'documents',
              'download',
              documentId,
              generation,
            ] as const),
    },
    conversations: {
      all: (organizationId: string) =>
        ['organizations', organizationId, 'conversations'] as const,
      list: (organizationId: string, scope?: 'all' | 'mine' | 'shared') =>
        scope === undefined
          ? ([
              'organizations',
              organizationId,
              'conversations',
              'list',
            ] as const)
          : ([
              'organizations',
              organizationId,
              'conversations',
              'list',
              scope,
            ] as const),
      palette: (organizationId: string) =>
        ['organizations', organizationId, 'conversations', 'palette'] as const,
      onboarding: (organizationId: string) =>
        [
          'organizations',
          organizationId,
          'conversations',
          'onboarding',
        ] as const,
      detail: (organizationId: string, conversationId: string) =>
        [
          'organizations',
          organizationId,
          'conversations',
          'detail',
          conversationId,
        ] as const,
    },
    answers: {
      list: (
        organizationId: string,
        conversationId?: string,
        askedBy?: 'me' | 'organization',
      ) =>
        conversationId === undefined
          ? ([
              'organizations',
              organizationId,
              'answers',
              'list',
              askedBy ?? '',
            ] as const)
          : ([
              'organizations',
              organizationId,
              'answers',
              'list',
              'conversation',
              conversationId,
              askedBy ?? '',
            ] as const),
      detail: (organizationId: string, answerId: string) =>
        [
          'organizations',
          organizationId,
          'answers',
          'detail',
          answerId,
        ] as const,
      followUps: (organizationId: string, answerId: string) =>
        [
          'organizations',
          organizationId,
          'answers',
          'follow-ups',
          answerId,
        ] as const,
    },
    questionSuggestions: (organizationId: string, locale: string) =>
      [
        'organizations',
        organizationId,
        'question-suggestions',
        locale,
      ] as const,
    search: (
      organizationId: string,
      query: string | null,
      filters?: {
        documentIds: string[];
        createdAfter: string;
        createdBefore: string;
      },
    ) =>
      [
        'organizations',
        organizationId,
        'search',
        query ?? '',
        filters,
      ] as const,
    aggregates: {
      contractTotals: (organizationId: string, documentId: string) =>
        [
          'organizations',
          organizationId,
          'aggregates',
          'contract-totals',
          documentId,
        ] as const,
    },
  },
};
