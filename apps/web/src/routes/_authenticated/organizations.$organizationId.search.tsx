import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PageHeader } from '~/components/page-header';
import { QueryRefreshIndicator } from '~/components/query-refresh-indicator';
import { RouteError } from '~/components/route-states';
import {
  SearchPageFilters,
  SearchPageForm,
  type SearchFilters,
} from '~/components/search-page-form';
import { SearchPageResults } from '~/components/search-page-results';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import { useReadyDocuments } from '~/hooks/use-ready-documents';
import { useSlashFocus } from '~/hooks/use-slash-focus';
import { queryKeys } from '~/lib/api/query-keys';
import { organizationCollectionsQuery } from '~/lib/api/query-options';
import { searchApi } from '~/lib/api/search';
import { useT } from '~/lib/i18n/hooks';
import { createTranslator } from '~/lib/i18n/translate';
import {
  clearRecentSearches,
  readRecentSearches,
  rememberSearch,
} from '~/lib/recent-searches';
import { pageHead } from '~/lib/seo';
import { searchQuerySchema } from '~/lib/validation';

export const Route = createFileRoute(
  '/_authenticated/organizations/$organizationId/search',
)({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search.q === 'string' ? search.q : undefined,
    collectionIds: Array.isArray(search.collectionIds)
      ? search.collectionIds
          .filter((id): id is string => typeof id === 'string')
          .slice(0, 20)
      : [],
    documentIds: Array.isArray(search.documentIds)
      ? search.documentIds
          .filter((id): id is string => typeof id === 'string')
          .slice(0, 20)
      : [],
    createdAfter:
      typeof search.createdAfter === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(search.createdAfter)
        ? search.createdAfter
        : '',
    createdBefore:
      typeof search.createdBefore === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(search.createdBefore)
        ? search.createdBefore
        : '',
  }),
  head: ({ match }) => {
    const t = createTranslator(match.context.locale);
    return pageHead({
      title: t('search.pageTitle'),
      description: t('search.pageDescription'),
    });
  },
  component: SearchPage,
});

function hasActiveSearchFilters(filters: SearchFilters): boolean {
  return (
    filters.collectionIds.length > 0 ||
    filters.documentIds.length > 0 ||
    filters.createdAfter !== '' ||
    filters.createdBefore !== ''
  );
}

function resolveSearchScopeLabel(
  filters: SearchFilters,
  documentId: string | undefined,
  documents: ReadonlyArray<{ id: string; title: string }>,
  t: ReturnType<typeof useT>,
): string {
  if (filters.documentIds.length > 1) {
    return t('search.scopeSelected');
  }
  if (documentId === undefined) {
    return t('search.scopeAll');
  }
  return (
    documents.find((document) => document.id === documentId)?.title ??
    t('search.scopeOne')
  );
}

function SearchPage() {
  const t = useT();
  const { organizationId } = Route.useParams();
  const inputRef = useRef<HTMLInputElement>(null);
  useSlashFocus(inputRef);
  const [draft, setDraft] = useState('');
  const [submitted, setSubmitted] = useState<string | null>(null);
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const reportError = useReportError();
  const [recent, setRecent] = useState(() =>
    readRecentSearches(organizationId),
  );

  useEffect(() => {
    if (filters.q) {
      setDraft(filters.q);
      setSubmitted(filters.q);
    }
  }, [filters.q]);

  const ready = useReadyDocuments(organizationId);
  const collections = useQuery(organizationCollectionsQuery(organizationId));
  const results = useQuery({
    queryKey: queryKeys.organizations.search(
      organizationId,
      submitted,
      filters,
    ),
    queryFn: ({ signal }) =>
      searchApi.search(organizationId, submitted ?? '', {
        signal,
        ...filters,
      }),
    enabled: submitted !== null,
    placeholderData: keepPreviousData,
  });

  useQueryErrorToast(collections.error, () => void collections.refetch());
  useQueryErrorToast(ready.query.error, () => void ready.query.refetch());
  useQueryErrorToast(results.error, () => void results.refetch());

  function handleFiltersChange(next: Partial<SearchFilters>) {
    void navigate({ search: { ...filters, ...next }, replace: true });
  }

  function handleClearFilters() {
    void navigate({
      search: {
        ...filters,
        documentIds: [],
        collectionIds: [],
        createdAfter: '',
        createdBefore: '',
      },
      replace: true,
    });
  }

  function runSearch(query: string) {
    setSubmitted(query);
    setRecent(rememberSearch(organizationId, query));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = searchQuerySchema(t).safeParse({ q: draft });
    if (!parsed.success) {
      reportError(
        new Error(
          parsed.error.issues[0]?.message ?? t('validation.searchRequired'),
        ),
      );
      return;
    }
    runSearch(parsed.data.q);
  }

  function handleClearSearch() {
    setDraft('');
    setSubmitted(null);
  }

  const documentId =
    filters.documentIds.length === 1 ? filters.documentIds[0] : undefined;
  const rows = results.data?.results ?? [];
  const isSearching = submitted !== null && results.isPending;
  const showClearFilters =
    hasActiveSearchFilters(filters) &&
    !(submitted !== null && results.isSuccess && rows.length === 0);
  const scopeLabel = resolveSearchScopeLabel(
    filters,
    documentId,
    ready.documents,
    t,
  );

  return (
    <div className="space-y-6">
      {collections.isError ? (
        <RouteError
          title={t('documents.collectionsLoadError')}
          onRetry={() => void collections.refetch()}
        />
      ) : null}
      {ready.query.isError ? (
        <RouteError
          title={t('documents.loadError')}
          onRetry={() => void ready.query.refetch()}
        />
      ) : null}
      <PageHeader
        title={t('nav.search')}
        description={t('search.description')}
      />

      <SearchPageForm
        inputRef={inputRef}
        draft={draft}
        isSearching={isSearching}
        onDraftChange={setDraft}
        onClear={handleClearSearch}
        onSubmit={handleSubmit}
      />

      <div className="space-y-2">
        <SearchPageFilters
          documents={ready.documents}
          collections={collections.data ?? []}
          filters={filters}
          showClearFilters={showClearFilters}
          onFiltersChange={handleFiltersChange}
          onClearFilters={handleClearFilters}
        />

        {submitted !== null ? (
          <QueryRefreshIndicator
            isFetching={results.isFetching}
            isPending={results.isPending}
            isPlaceholderData={results.isPlaceholderData}
          />
        ) : null}
      </div>

      <SearchPageResults
        organizationId={organizationId}
        submitted={submitted}
        recent={recent}
        rows={rows}
        scopeLabel={scopeLabel}
        documentId={documentId}
        isSearching={isSearching}
        isError={results.isError}
        isSuccess={results.isSuccess}
        onRetry={() => void results.refetch()}
        onClearRecent={() => {
          clearRecentSearches(organizationId);
          setRecent([]);
        }}
        onSelectRecent={(query) => {
          setDraft(query);
          runSearch(query);
        }}
        onClearFilters={handleClearFilters}
      />
    </div>
  );
}
