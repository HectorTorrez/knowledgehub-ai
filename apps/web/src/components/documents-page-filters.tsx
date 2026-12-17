import type { DocumentStatus } from '@knowledgehub/shared-types';
import { Search, X } from 'lucide-react';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { useT } from '~/lib/i18n/hooks';

export const ALL_STATUSES = 'ALL';
export type StatusFilter = DocumentStatus | typeof ALL_STATUSES;
export type DocumentOrder = 'createdAt_desc' | 'createdAt_asc';

export interface DocumentsFiltersBarProps {
  queryDraft: string;
  onQueryDraftChange: (value: string) => void;
  onClearSearch: () => void;
  collectionId: string;
  onCollectionIdChange: (value: string) => void;
  collections: ReadonlyArray<{ id: string; name: string }>;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  order: DocumentOrder;
  onOrderChange: (value: DocumentOrder) => void;
  hasFilters: boolean;
  onResetFilters: () => void;
}

export function DocumentsFiltersBar({
  queryDraft,
  onQueryDraftChange,
  onClearSearch,
  collectionId,
  onCollectionIdChange,
  collections,
  statusFilter,
  onStatusFilterChange,
  order,
  onOrderChange,
  hasFilters,
  onResetFilters,
}: Readonly<DocumentsFiltersBarProps>) {
  const t = useT();

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-0 grow-[3] basis-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={queryDraft}
            onChange={(event) => onQueryDraftChange(event.target.value)}
            placeholder={t('documents.searchPlaceholder')}
            aria-label={t('documents.searchLabel')}
            enterKeyHint="search"
            maxLength={200}
            className="pr-12 pl-9 sm:pr-9"
          />
          {queryDraft.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClearSearch}
              aria-label={t('documents.clearSearch')}
              className="absolute top-1/2 right-1.5 size-9 -translate-y-1/2 sm:size-8 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </Button>
          ) : null}
        </div>
        <Select value={collectionId} onValueChange={onCollectionIdChange}>
          <SelectTrigger
            className="min-w-0 grow basis-44"
            aria-label={t('documents.filterCollection')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('documents.allCollections')}</SelectItem>
            {collections.map((collection) => (
              <SelectItem key={collection.id} value={collection.id}>
                {collection.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={(value) => onStatusFilterChange(value as StatusFilter)}
        >
          <SelectTrigger
            className="min-w-0 grow basis-40"
            aria-label={t('documents.filterStatus')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STATUSES}>
              {t('documents.allStatuses')}
            </SelectItem>
            <SelectItem value="READY">{t('documentStatus.READY')}</SelectItem>
            <SelectItem value="PROCESSING">
              {t('documentStatus.PROCESSING')}
            </SelectItem>
            <SelectItem value="PENDING">
              {t('documentStatus.PENDING')}
            </SelectItem>
            <SelectItem value="FAILED">{t('documentStatus.FAILED')}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={order}
          onValueChange={(value) => onOrderChange(value as DocumentOrder)}
        >
          <SelectTrigger
            className="min-w-0 grow basis-40"
            aria-label={t('documents.sort')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="createdAt_desc">
              {t('documents.newestFirst')}
            </SelectItem>
            <SelectItem value="createdAt_asc">
              {t('documents.oldestFirst')}
            </SelectItem>
          </SelectContent>
        </Select>
        {hasFilters ? (
          <Button type="button" variant="ghost" onClick={onResetFilters}>
            {t('documents.reset')}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
