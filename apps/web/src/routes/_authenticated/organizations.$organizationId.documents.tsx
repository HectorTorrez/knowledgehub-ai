import { createFileRoute, useRouterState } from '@tanstack/react-router';
import { RefreshCw, Upload } from 'lucide-react';
import { useEffect } from 'react';
import { CollectionsManager } from '~/components/collections-manager';
import {
  DocumentsDeleteDialog,
  DocumentsRenameDialog,
} from '~/components/documents-page-dialogs';
import { DocumentsFiltersBar } from '~/components/documents-page-filters';
import {
  DocumentsEmptyState,
  DocumentsList,
} from '~/components/documents-page-list';
import { DocumentsUploadDialogContent } from '~/components/documents-page-upload-dialog';
import { PageHeader } from '~/components/page-header';
import { QueryRefreshIndicator } from '~/components/query-refresh-indicator';
import { RouteError } from '~/components/route-states';
import { Button } from '~/components/ui/button';
import { Dialog, DialogTrigger } from '~/components/ui/dialog';
import { Skeleton } from '~/components/ui/skeleton';
import {
  useDocumentsMutations,
  useDocumentsQueries,
} from '~/hooks/use-documents-page';
import { useIsDemoAccount } from '~/hooks/use-auth';
import { useDocumentsUpload } from '~/hooks/use-documents-upload';
import { useT } from '~/lib/i18n/hooks';
import { createTranslator } from '~/lib/i18n/translate';
import { pageHead } from '~/lib/seo';
import { cn } from '~/lib/utils';

export const Route = createFileRoute(
  '/_authenticated/organizations/$organizationId/documents',
)({
  head: ({ match }) => {
    const t = createTranslator(match.context.locale);
    return pageHead({
      title: t('documents.pageTitle'),
      description: t('documents.pageDescription'),
    });
  },
  component: DocumentsPage,
});

function DocumentsPage() {
  const t = useT();
  const { organizationId } = Route.useParams();
  const hash = useRouterState({ select: (state) => state.location.hash });
  const navigate = Route.useNavigate();

  const state = useDocumentsQueries(organizationId);
  const mutations = useDocumentsMutations(organizationId);
  const upload = useDocumentsUpload(organizationId, state.collectionId);
  const { setUploadOpen } = upload;

  useEffect(() => {
    if (hash === 'upload') {
      setUploadOpen(true);
      void navigate({ hash: '', replace: true });
    }
  }, [hash, navigate, setUploadOpen]);

  const collections = state.collections.data ?? [];
  const isDemoAccount = useIsDemoAccount();

  return (
    <>
      <Dialog
        open={upload.uploadOpen}
        onOpenChange={upload.handleUploadOpenChange}
      >
        <div className="space-y-8">
          <PageHeader
            title={t('nav.documents')}
            description={t('documents.description')}
            action={
              <div className="flex flex-wrap items-center gap-2">
                {state.canWrite && !isDemoAccount ? (
                  <CollectionsManager
                    organizationId={organizationId}
                    collections={collections}
                  />
                ) : null}
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t('documents.refresh')}
                  onClick={() => void state.documents.refetch()}
                  disabled={state.documents.isFetching}
                >
                  <RefreshCw
                    className={cn(state.documents.isFetching && 'animate-spin')}
                  />
                </Button>
                {state.canWrite ? (
                  <DialogTrigger asChild>
                    <Button>
                      <Upload />
                      {t('documents.uploadDocument')}
                    </Button>
                  </DialogTrigger>
                ) : null}
              </div>
            }
          />

          <div className="space-y-2">
            <DocumentsFiltersBar
              queryDraft={state.queryDraft}
              onQueryDraftChange={state.setQueryDraft}
              onClearSearch={state.clearSearch}
              collectionId={state.collectionId}
              onCollectionIdChange={state.setCollectionId}
              collections={collections}
              statusFilter={state.statusFilter}
              onStatusFilterChange={state.setStatusFilter}
              order={state.order}
              onOrderChange={state.setOrder}
              hasFilters={state.hasFilters}
              onResetFilters={state.resetFilters}
            />

            <QueryRefreshIndicator
              isFetching={state.documents.isFetching}
              isPending={state.documents.isPending}
              isPlaceholderData={state.documents.isPlaceholderData}
            />
          </div>

          {state.collections.isError ? (
            <RouteError
              title={t('documents.collectionsLoadError')}
              onRetry={() => void state.collections.refetch()}
            />
          ) : null}

          {state.documents.isPending ? (
            <div className="divide-y rounded-xl border bg-card">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center gap-4 px-4 py-4 sm:px-6"
                >
                  <Skeleton className="size-10 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-48 max-w-full" />
                    <Skeleton className="h-3.5 w-64 max-w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {state.documents.isError ? (
            <RouteError
              title={t('documents.loadError')}
              onRetry={() => void state.documents.refetch()}
            />
          ) : null}

          {state.documents.isSuccess && !state.hasDocuments ? (
            <DocumentsEmptyState
              hasFilters={state.hasFilters}
              canWrite={state.canWrite}
              onResetFilters={state.resetFilters}
            />
          ) : null}

          {state.hasDocuments ? (
            <DocumentsList
              organizationId={organizationId}
              rows={state.rows}
              canWrite={state.canWrite}
              selectedIds={state.selectedIds}
              selectedRows={state.selectedRows}
              allSelected={state.allSelected}
              collections={collections}
              hasNextPage={state.documents.hasNextPage}
              isFetchingNextPage={state.documents.isFetchingNextPage}
              reprocessing={mutations.reprocess.isPending}
              onToggleSelected={state.toggleSelected}
              onToggleAll={state.toggleAll}
              onClearSelection={state.clearSelection}
              onFetchNextPage={() => void state.documents.fetchNextPage()}
              onReprocess={(documentId) =>
                mutations.reprocess.mutate(documentId)
              }
              onRename={mutations.openRename}
              onDelete={mutations.setDeleteTarget}
            />
          ) : null}
        </div>

        <DocumentsUploadDialogContent
          canWrite={state.canWrite}
          collections={collections}
          importMode={upload.importMode}
          onImportModeChange={upload.setImportMode}
          importUrl={upload.importUrl}
          onImportUrlChange={upload.setImportUrl}
          importTitle={upload.importTitle}
          onImportTitleChange={upload.setImportTitle}
          importError={upload.importError}
          importing={upload.importing}
          onImportSubmit={upload.handleImport}
          uploadItems={upload.uploadItems}
          uploadCollectionIds={upload.uploadCollectionIds}
          onUploadCollectionIdsChange={upload.setUploadCollectionIds}
          uploading={upload.uploading}
          onFilesAdd={(files) => void upload.addFiles(files)}
          onRemoveItem={upload.removeUploadItem}
          onCancelUpload={upload.cancelUpload}
          onUploadSubmit={upload.handleUpload}
          onClose={() => upload.handleUploadOpenChange(false)}
        />
      </Dialog>

      <DocumentsRenameDialog
        open={mutations.renameTarget !== null}
        title={mutations.renameTitle}
        saving={mutations.rename.isPending}
        onTitleChange={mutations.setRenameTitle}
        onClose={() => mutations.setRenameTarget(null)}
        onSubmit={mutations.handleRename}
      />

      <DocumentsDeleteDialog
        target={mutations.deleteTarget}
        deleting={mutations.remove.isPending}
        onClose={() => mutations.setDeleteTarget(null)}
        onConfirm={() => void mutations.handleDelete()}
      />
    </>
  );
}
