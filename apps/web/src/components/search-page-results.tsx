import type { SearchResult } from '@knowledgehub/shared-types';
import { Link } from '@tanstack/react-router';
import { History, Search as SearchIcon, Sparkles } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { EmptyState } from '~/components/empty-state';
import { RouteError } from '~/components/route-states';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import { useT } from '~/lib/i18n/hooks';

export interface SearchPageResultsProps {
  organizationId: string;
  submitted: string | null;
  recent: string[];
  rows: SearchResult[];
  scopeLabel: string;
  documentId?: string;
  isSearching: boolean;
  isError: boolean;
  isSuccess: boolean;
  onRetry: () => void;
  onClearRecent: () => void;
  onSelectRecent: (query: string) => void;
  onClearFilters: () => void;
}

export function SearchPageResults({
  organizationId,
  submitted,
  recent,
  rows,
  scopeLabel,
  documentId,
  isSearching,
  isError,
  isSuccess,
  onRetry,
  onClearRecent,
  onSelectRecent,
  onClearFilters,
}: Readonly<SearchPageResultsProps>) {
  const t = useT();

  if (submitted === null) {
    return (
      <div className="space-y-6">
        {recent.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <History className="size-4 text-muted-foreground" />
                {t('search.recent')}
              </h2>
              <Button variant="ghost" size="sm" onClick={onClearRecent}>
                {t('search.clear')}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {recent.map((query) => (
                <Button
                  key={query}
                  variant="outline"
                  size="sm"
                  className="min-h-11 rounded-full sm:min-h-0"
                  onClick={() => onSelectRecent(query)}
                >
                  {query}
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        <EmptyState
          icon={SearchIcon}
          title={t('search.emptyTitle')}
          description={t('search.emptyDescription')}
        />
      </div>
    );
  }

  if (isSearching) {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (isError) {
    return <RouteError title={t('search.loadError')} onRetry={onRetry} />;
  }

  if (isSuccess && rows.length === 0) {
    return (
      <EmptyState
        icon={SearchIcon}
        title={t('search.noResults')}
        description={t('search.noResultsDescription', {
          query: submitted,
          scope: scopeLabel,
        })}
        action={
          <Button onClick={onClearFilters}>{t('search.clearFilters')}</Button>
        }
      />
    );
  }

  if (rows.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" role="status">
          {t('search.resultsFor', {
            count: rows.length,
            query: submitted,
            scope: scopeLabel,
          })}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link
            to="/organizations/$organizationId/ask"
            params={{ organizationId }}
            search={{ q: submitted, documentId }}
          >
            <Sparkles />
            {t('search.askInstead')}
          </Link>
        </Button>
      </div>
      {rows.map((result) => (
        <SearchResultCard
          key={result.documentId}
          organizationId={organizationId}
          result={result}
        />
      ))}
    </div>
  );
}

function SearchResultCard({
  organizationId,
  result,
}: Readonly<{ organizationId: string; result: SearchResult }>) {
  const t = useT();
  const match = Math.max(0, Math.min(100, Math.round(result.score * 100)));
  const [expanded, setExpanded] = useState(false);

  return (
    <Card>
      <CardContent>
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/organizations/$organizationId/documents/$documentId"
            params={{ organizationId, documentId: result.documentId }}
            search={{
              page: result.matches[0]?.pageNumber,
              quote: result.matches[0]?.excerpt,
            }}
            className="min-w-0 truncate text-sm font-medium hover:underline"
            title={t('search.openDocument', { title: result.documentTitle })}
          >
            {result.documentTitle}
          </Link>
          <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
            <span>{t('search.match', { percent: match })}</span>
            <span>
              {t('search.page', { page: result.matches[0]?.pageNumber ?? '' })}
            </span>
          </div>
        </div>
        <p className="mt-2 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
          {result.matches[0] ? (
            <HighlightedExcerpt match={result.matches[0]} />
          ) : null}
        </p>
        {result.matches.length > 1 ? (
          <div className="mt-3 space-y-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded}
            >
              {expanded
                ? t('search.showFewer')
                : t('search.moreMatches', { count: result.matches.length - 1 })}
            </Button>
            {expanded
              ? result.matches.slice(1).map((item) => (
                  <div
                    key={`${item.pageNumber}-${item.chunkIndex}`}
                    className="text-sm text-muted-foreground"
                  >
                    <span>{t('search.page', { page: item.pageNumber })}</span>
                    <p className="wrap-anywhere">
                      <HighlightedExcerpt match={item} />
                    </p>
                  </div>
                ))
              : null}
          </div>
        ) : null}
        <Button variant="outline" size="sm" className="mt-3" asChild>
          <Link
            to="/organizations/$organizationId/ask"
            params={{ organizationId }}
            search={{ documentId: result.documentId }}
          >
            {t('search.askAboutDocument')}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function HighlightedExcerpt({
  match,
}: Readonly<{ match: SearchResult['matches'][number] }>) {
  const ranges = match.highlights
    .map(({ start, end }) => ({
      start: Math.max(0, start),
      end: Math.min(match.excerpt.length, end),
    }))
    .filter(({ start, end }) => start < end)
    .sort((a, b) => a.start - b.start);
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const range of ranges) {
    const start = Math.max(cursor, range.start);
    if (range.end <= start) continue;
    if (start > cursor) parts.push(match.excerpt.slice(cursor, start));
    parts.push(
      <mark key={`${start}-${range.end}`}>
        {match.excerpt.slice(start, range.end)}
      </mark>,
    );
    cursor = range.end;
  }
  parts.push(match.excerpt.slice(cursor));
  return <>{parts}</>;
}
