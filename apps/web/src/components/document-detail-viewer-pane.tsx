import { Link } from '@tanstack/react-router';
import { Eye, History, RotateCcw, TriangleAlert } from 'lucide-react';
import { ContractTotalsCard } from '~/components/contract-totals-card';
import type { DocumentDetailEntry } from '~/components/document-detail-header';
import { DocumentProgress } from '~/components/document-progress';
import { DocumentViewer } from '~/components/document-viewer';
import { Button } from '~/components/ui/button';
import { buttonVariants } from '~/components/ui/button-variants';
import {
  canPreviewDocument,
  documentContentTypeLabel,
  documentFailureGuidance,
} from '~/lib/document-display';
import { useT } from '~/lib/i18n/hooks';

const ACTIVE_STATUSES = new Set(['PENDING', 'PROCESSING']);

export interface DocumentDetailViewerPaneProps {
  organizationId: string;
  documentId: string;
  entry: DocumentDetailEntry;
  isReady: boolean;
  generation?: number;
  page?: number;
  quote?: string;
  previewContentType: string | null;
  originalAvailable: boolean;
  downloadUrl?: string;
  downloadUpdatedAt: number;
  downloadError: boolean;
  canWrite: boolean;
  canDelete: boolean;
  reprocessing: boolean;
  onReprocess: () => void;
  onOpenDelete: () => void;
  onRetryDownload: () => void;
}

export function DocumentDetailViewerPane({
  organizationId,
  documentId,
  entry,
  isReady,
  generation,
  page,
  quote,
  previewContentType,
  originalAvailable,
  downloadUrl,
  downloadUpdatedAt,
  downloadError,
  canWrite,
  canDelete,
  reprocessing,
  onReprocess,
  onOpenDelete,
  onRetryDownload,
}: Readonly<DocumentDetailViewerPaneProps>) {
  const t = useT();
  const viewingOlderVersion =
    generation !== undefined &&
    entry.generation !== undefined &&
    generation < entry.generation;
  const previewable = canPreviewDocument(previewContentType);

  return (
    <div className="min-w-0 space-y-4">
      {entry.status === 'FAILED' ? (
        <DocumentFailureAlert
          organizationId={organizationId}
          failureReason={entry.failureReason}
          canWrite={canWrite}
          canDelete={canDelete}
          reprocessing={reprocessing}
          onReprocess={onReprocess}
          onOpenDelete={onOpenDelete}
        />
      ) : null}

      {ACTIVE_STATUSES.has(entry.status) ? (
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm font-medium">
            {t('documentDetail.processingTitle')}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('documentDetail.refreshing')}
          </p>
          <DocumentProgress document={entry} detailed />
        </div>
      ) : null}

      {viewingOlderVersion ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-info/30 bg-info/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-center gap-2">
            <History className="size-4 shrink-0 text-info" />
            {t('documentVersions.outdated', { generation })}
          </p>
          <Link
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            to="/organizations/$organizationId/documents/$documentId"
            params={{ organizationId, documentId }}
          >
            {t('documentDetail.viewCurrent')}
          </Link>
        </div>
      ) : null}

      {originalAvailable && downloadError ? (
        <p className="rounded-xl border p-4 text-sm text-muted-foreground">
          {t('documentDetail.originalUnavailable')}{' '}
          <button
            type="button"
            className="font-medium text-foreground underline underline-offset-4"
            onClick={onRetryDownload}
          >
            {t('common.tryAgain')}
          </button>
        </p>
      ) : null}

      {downloadUrl && previewable ? (
        <DocumentViewer
          key={downloadUpdatedAt}
          url={downloadUrl}
          contentType={previewContentType}
          page={page}
          quote={quote}
          onRetry={onRetryDownload}
        />
      ) : null}

      {downloadUrl && !previewable ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted">
            <Eye className="size-5 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <p className="font-medium">
              {t('documentDetail.noPreview', {
                type: documentContentTypeLabel(previewContentType, t),
              })}
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {t('documentDetail.noPreviewHint')}
            </p>
          </div>
        </div>
      ) : null}

      {isReady ? (
        <ContractTotalsCard
          organizationId={organizationId}
          documentId={documentId}
        />
      ) : null}
    </div>
  );
}

function DocumentFailureAlert({
  organizationId,
  failureReason,
  canWrite,
  canDelete,
  reprocessing,
  onReprocess,
  onOpenDelete,
}: Readonly<{
  organizationId: string;
  failureReason?: string | null;
  canWrite: boolean;
  canDelete: boolean;
  reprocessing: boolean;
  onReprocess: () => void;
  onOpenDelete: () => void;
}>) {
  const t = useT();
  const failure = documentFailureGuidance(failureReason ?? null, t);

  return (
    <div
      role="alert"
      className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4"
    >
      <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium text-destructive">{failure.title}</p>
        <p className="text-sm text-muted-foreground">{failure.description}</p>
        {failureReason ? (
          <p className="font-mono text-xs text-muted-foreground">
            {t('documentDetail.failureCode', { code: failureReason })}
          </p>
        ) : null}
        {canWrite || canDelete ? (
          <div className="flex flex-wrap gap-2 pt-2">
            {canWrite ? (
              <>
                <Button
                  size="sm"
                  variant={
                    failure.action === 'reprocess' ? 'default' : 'outline'
                  }
                  onClick={onReprocess}
                  disabled={reprocessing}
                >
                  <RotateCcw />
                  {t('documentDetail.reprocess')}
                </Button>
                <Link
                  className={buttonVariants({
                    variant:
                      failure.action === 'replace' ? 'default' : 'outline',
                    size: 'sm',
                  })}
                  to="/organizations/$organizationId/documents"
                  params={{ organizationId }}
                  hash="upload"
                >
                  {t('documentDetail.uploadAgain')}
                </Link>
              </>
            ) : null}
            {canDelete ? (
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={onOpenDelete}
              >
                {t('documents.delete')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
