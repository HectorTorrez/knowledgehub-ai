import type { ComponentProps } from 'react';
import type { DocumentSummary } from '@knowledgehub/shared-types';
import { Link } from '@tanstack/react-router';
import {
  FileText,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { CollectionBadges } from '~/components/collections-manager';
import { DocumentBulkActions } from '~/components/document-bulk-actions';
import { DocumentProgress } from '~/components/document-progress';
import { DocumentReviewBadge } from '~/components/document-review';
import { DocumentStatusBadge } from '~/components/document-status-badge';
import { EmptyState } from '~/components/empty-state';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Checkbox } from '~/components/ui/checkbox';
import { DialogTrigger } from '~/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Spinner } from '~/components/ui/spinner';
import {
  documentContentTypeIcon,
  documentFailureMessage,
} from '~/lib/document-display';
import { formatBytes, formatDate } from '~/lib/format';
import { useIsDemoAccount } from '~/hooks/use-auth';
import { useLocale, useT } from '~/lib/i18n/hooks';
import { cn } from '~/lib/utils';

type CollectionsProp = ComponentProps<
  typeof DocumentBulkActions
>['collections'];

export interface DocumentsListProps {
  organizationId: string;
  rows: DocumentSummary[];
  canWrite: boolean;
  selectedIds: ReadonlySet<string>;
  selectedRows: DocumentSummary[];
  allSelected: boolean;
  collections: CollectionsProp;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  reprocessing: boolean;
  onToggleSelected: (documentId: string) => void;
  onToggleAll: () => void;
  onClearSelection: () => void;
  onFetchNextPage: () => void;
  onReprocess: (documentId: string) => void;
  onRename: (document: DocumentSummary) => void;
  onDelete: (document: DocumentSummary) => void;
}

export function DocumentsList({
  organizationId,
  rows,
  canWrite,
  selectedIds,
  selectedRows,
  allSelected,
  collections,
  hasNextPage,
  isFetchingNextPage,
  reprocessing,
  onToggleSelected,
  onToggleAll,
  onClearSelection,
  onFetchNextPage,
  onReprocess,
  onRename,
  onDelete,
}: Readonly<DocumentsListProps>) {
  const t = useT();
  const isDemoAccount = useIsDemoAccount();

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-0">
          {canWrite ? (
            <div className="flex items-center gap-3 border-b px-4 py-2.5 sm:px-6">
              <SelectionCheckbox
                checked={allSelected}
                indeterminate={selectedRows.length > 0 && !allSelected}
                label={t('bulkDocuments.selectAll')}
                onChange={onToggleAll}
              />
              <span className="text-xs text-muted-foreground tabular-nums">
                {selectedRows.length > 0
                  ? t('bulkDocuments.selected', { count: selectedRows.length })
                  : t('bulkDocuments.selectAll')}
              </span>
            </div>
          ) : null}
          <ul className="divide-y">
            {rows.map((document) => (
              <DocumentRow
                key={document.id}
                organizationId={organizationId}
                document={document}
                canWrite={canWrite && !(isDemoAccount && document.isSample)}
                selected={selectedIds.has(document.id)}
                reprocessing={reprocessing}
                onToggleSelected={() => onToggleSelected(document.id)}
                onReprocess={() => onReprocess(document.id)}
                onRename={() => onRename(document)}
                onDelete={() => onDelete(document)}
              />
            ))}
          </ul>
        </CardContent>
      </Card>

      {canWrite && selectedRows.length > 0 ? (
        <DocumentBulkActions
          organizationId={organizationId}
          selected={selectedRows}
          collections={collections}
          onClear={onClearSelection}
        />
      ) : null}

      {hasNextPage ? (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={onFetchNextPage}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? <Spinner /> : null}
            {t('orgSettings.loadMore')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function DocumentRow({
  organizationId,
  document,
  canWrite,
  selected,
  reprocessing,
  onToggleSelected,
  onReprocess,
  onRename,
  onDelete,
}: Readonly<{
  organizationId: string;
  document: DocumentSummary;
  canWrite: boolean;
  selected: boolean;
  reprocessing: boolean;
  onToggleSelected: () => void;
  onReprocess: () => void;
  onRename: () => void;
  onDelete: () => void;
}>) {
  const t = useT();
  const locale = useLocale();
  const DocumentIcon = documentContentTypeIcon(document.contentType);

  return (
    <li
      className={cn(
        'flex items-start gap-2 px-4 py-4 sm:items-center sm:gap-4 sm:px-6',
        selected && 'bg-brand/5',
      )}
    >
      {canWrite ? (
        <SelectionCheckbox
          checked={selected}
          label={t('bulkDocuments.selectDocument', { title: document.title })}
          onChange={onToggleSelected}
          className="mt-3 sm:mt-0"
        />
      ) : null}
      <Link
        to="/organizations/$organizationId/documents/$documentId"
        params={{ organizationId, documentId: document.id }}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring sm:items-center sm:gap-4"
      >
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-md',
            document.status === 'READY'
              ? 'bg-brand/10 text-brand'
              : 'bg-muted text-muted-foreground',
          )}
        >
          <DocumentIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <span
            className="block text-sm font-medium break-words line-clamp-2 sm:line-clamp-1"
            title={document.title}
          >
            {document.title}
          </span>
          <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <DocumentStatusBadge status={document.status} />
            <DocumentReviewBadge review={document.review} />
            <span
              className="min-w-0 truncate text-xs text-muted-foreground"
              title={document.originalFileName ?? undefined}
            >
              {document.originalFileName ?? t('documents.uploadPending')}
              {document.sizeBytes !== null
                ? ` · ${formatBytes(document.sizeBytes, locale)}`
                : ''}
              {` · ${formatDate(document.createdAt, locale)}`}
            </span>
          </span>
          <CollectionBadges collections={document.collections ?? []} />
          <DocumentProgress document={document} />
          {document.status === 'FAILED' ? (
            <span className="mt-1 block text-xs break-words text-destructive">
              {document.failureKind === 'VERIFICATION'
                ? t('documents.verificationFailed')
                : t('documents.processingFailed')}
              {document.failureReason
                ? `: ${documentFailureMessage(document.failureReason, t)}`
                : ''}
            </span>
          ) : null}
        </div>
      </Link>
      {canWrite ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('documents.actionsFor', { title: document.title })}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {document.status === 'FAILED' ? (
              <DropdownMenuItem onSelect={onReprocess} disabled={reprocessing}>
                <RotateCcw />
                {t('documents.retryProcessing')}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={onRename}>
              <Pencil />
              {t('documents.rename')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={onDelete}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 />
              {t('documents.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </li>
  );
}

function SelectionCheckbox({
  checked,
  indeterminate = false,
  label,
  onChange,
  className,
}: Readonly<{
  checked: boolean;
  indeterminate?: boolean;
  label: string;
  onChange: () => void;
  className?: string;
}>) {
  return (
    <Checkbox
      checked={indeterminate ? 'indeterminate' : checked}
      aria-label={label}
      onCheckedChange={() => onChange()}
      className={cn('size-5 sm:size-4', className)}
    />
  );
}

export function DocumentsEmptyState({
  hasFilters,
  canWrite,
  onResetFilters,
}: Readonly<{
  hasFilters: boolean;
  canWrite: boolean;
  onResetFilters: () => void;
}>) {
  const t = useT();

  if (hasFilters) {
    return (
      <EmptyState
        icon={Search}
        title={t('documents.noMatchingTitle')}
        description={t('documents.noMatchingDescription')}
        action={
          <Button variant="outline" onClick={onResetFilters}>
            {t('documents.resetFilters')}
          </Button>
        }
      />
    );
  }

  return (
    <EmptyState
      icon={FileText}
      title={t('documents.noDocumentsTitle')}
      description={
        canWrite
          ? t('documents.noDocumentsWrite')
          : t('documents.noDocumentsRead')
      }
      action={
        canWrite ? (
          <DialogTrigger asChild>
            <Button>
              <Upload />
              {t('documents.uploadFirst')}
            </Button>
          </DialogTrigger>
        ) : undefined
      }
    />
  );
}
