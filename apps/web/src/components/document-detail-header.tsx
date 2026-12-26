import type { MouseEvent } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  Download,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import { DocumentReviewBadge } from '~/components/document-review';
import { DocumentStatusBadge } from '~/components/document-status-badge';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import type { documentsApi } from '~/lib/api/documents';
import { useT } from '~/lib/i18n/hooks';

export type DocumentDetailEntry = Awaited<
  ReturnType<typeof documentsApi.detail>
>['document'];

function withPage(url: string, page?: number): string {
  return page === undefined ? url : `${url}#page=${page}`;
}

export function DocumentDetailBackLink({
  organizationId,
}: Readonly<{ organizationId: string }>) {
  const t = useT();

  return (
    <Link
      to="/organizations/$organizationId/documents"
      params={{ organizationId }}
      className="inline-flex items-center gap-1 py-2 -my-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="size-4" />
      {t('ask.allDocuments')}
    </Link>
  );
}

export interface DocumentDetailHeaderProps {
  organizationId: string;
  documentId: string;
  entry: DocumentDetailEntry;
  isReady: boolean;
  downloadUrl?: string;
  page?: number;
  canWrite: boolean;
  canDelete: boolean;
  onOpenOriginal: (event: MouseEvent<HTMLAnchorElement>) => void;
  onOpenRename: () => void;
  onOpenDelete: () => void;
}

export function DocumentDetailHeader({
  organizationId,
  documentId,
  entry,
  isReady,
  downloadUrl,
  page,
  canWrite,
  canDelete,
  onOpenOriginal,
  onOpenRename,
  onOpenDelete,
}: Readonly<DocumentDetailHeaderProps>) {
  const t = useT();
  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0 space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight break-words">
          {entry.title}
        </h1>
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          <DocumentStatusBadge status={entry.status} />
          <DocumentReviewBadge review={entry.review} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap">
        {isReady ? (
          <Button asChild>
            <Link
              to="/organizations/$organizationId/ask"
              params={{ organizationId }}
              search={{ documentId }}
            >
              <MessageSquare />
              {t('search.askAboutDocument')}
            </Link>
          </Button>
        ) : null}
        {downloadUrl ? (
          <Button variant="outline" asChild>
            <a
              href={withPage(downloadUrl, page)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onOpenOriginal}
            >
              <Download />
              {t('documentDetail.downloadOriginal')}
            </a>
          </Button>
        ) : entry.status !== 'PENDING' &&
          entry.failureKind !== 'VERIFICATION' ? (
          <Button variant="outline" disabled>
            <Download />
            {t('documentDetail.downloadOriginal')}
          </Button>
        ) : null}
        {canWrite || canDelete ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label={t('documentDetail.moreActions')}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {canWrite ? (
                <DropdownMenuItem onSelect={onOpenRename}>
                  <Pencil />
                  {t('documents.rename')}
                </DropdownMenuItem>
              ) : null}
              {canWrite && canDelete ? <DropdownMenuSeparator /> : null}
              {canDelete ? (
                <DropdownMenuItem
                  className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                  onSelect={onOpenDelete}
                >
                  <Trash2 />
                  {t('documents.delete')}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </header>
  );
}
