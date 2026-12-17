import { parseISO } from 'date-fns';
import { Search as SearchIcon, X as XIcon } from 'lucide-react';
import type { FormEvent, RefObject } from 'react';
import { DatePicker } from '~/components/date-picker';
import { DocumentMultiSelect } from '~/components/document-multi-select';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Spinner } from '~/components/ui/spinner';
import { useT } from '~/lib/i18n/hooks';
import { SEARCH_QUERY_MAX_LENGTH } from '~/lib/validation';

export interface SearchFilters {
  q?: string;
  collectionIds: string[];
  documentIds: string[];
  createdAfter: string;
  createdBefore: string;
}

export function SearchPageForm({
  inputRef,
  draft,
  isSearching,
  onDraftChange,
  onClear,
  onSubmit,
}: Readonly<{
  inputRef: RefObject<HTMLInputElement | null>;
  draft: string;
  isSearching: boolean;
  onDraftChange: (value: string) => void;
  onClear: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  const t = useT();

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row">
      <div className="relative flex-1">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          placeholder={t('search.placeholder')}
          aria-label={t('search.queryLabel')}
          maxLength={SEARCH_QUERY_MAX_LENGTH}
          className="pr-12 pl-9 sm:pr-9"
        />
        {draft.length > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClear}
            aria-label={t('documents.clearSearch')}
            className="absolute top-1/2 right-1.5 size-9 -translate-y-1/2 sm:size-8 text-muted-foreground hover:text-foreground"
          >
            <XIcon className="size-4" />
          </Button>
        ) : null}
      </div>
      <Button type="submit" disabled={isSearching}>
        {isSearching ? (
          <>
            <Spinner />
            {t('search.searching')}
          </>
        ) : (
          <>
            <SearchIcon />
            {t('nav.search')}
          </>
        )}
      </Button>
    </form>
  );
}

export function SearchPageFilters({
  documents,
  collections,
  filters,
  showClearFilters,
  onFiltersChange,
  onClearFilters,
}: Readonly<{
  documents: ReadonlyArray<{ id: string; title: string }>;
  collections: ReadonlyArray<{ id: string; name: string }>;
  filters: SearchFilters;
  showClearFilters: boolean;
  onFiltersChange: (next: Partial<SearchFilters>) => void;
  onClearFilters: () => void;
}>) {
  const t = useT();
  const createdAfter =
    filters.createdAfter === '' ? undefined : parseISO(filters.createdAfter);
  const createdBefore =
    filters.createdBefore === '' ? undefined : parseISO(filters.createdBefore);
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  return (
    <Card>
      <CardContent className="grid gap-3 p-4 sm:grid-cols-2 sm:items-end xl:grid-cols-4">
        <DocumentMultiSelect
          className="sm:w-full"
          documents={documents}
          selectedIds={filters.documentIds}
          onChange={(documentIds) => onFiltersChange({ documentIds })}
        />
        <DocumentMultiSelect
          className="sm:w-full"
          label={t('search.collections')}
          emptyLabel={t('documents.allCollections')}
          documents={collections.map((item) => ({
            id: item.id,
            title: item.name,
          }))}
          selectedIds={filters.collectionIds}
          onChange={(collectionIds) => onFiltersChange({ collectionIds })}
        />
        <div className="space-y-1.5">
          <Label htmlFor="search-created-after">
            {t('search.createdAfter')}
          </Label>
          <DatePicker
            id="search-created-after"
            ariaLabel={t('search.createdAfter')}
            className="sm:w-full"
            value={filters.createdAfter}
            max={createdBefore ?? endOfToday}
            onChange={(value) => onFiltersChange({ createdAfter: value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="search-created-before">
            {t('search.createdBefore')}
          </Label>
          <DatePicker
            id="search-created-before"
            ariaLabel={t('search.createdBefore')}
            className="sm:w-full"
            value={filters.createdBefore}
            min={createdAfter}
            max={endOfToday}
            onChange={(value) => onFiltersChange({ createdBefore: value })}
          />
        </div>
        {showClearFilters ? (
          <Button
            type="button"
            variant="outline"
            className="sm:col-span-2 sm:justify-self-start xl:col-span-4"
            onClick={onClearFilters}
          >
            {t('search.clearFilters')}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
