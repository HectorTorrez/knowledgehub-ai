import type { DocumentDetailResponse } from '@knowledgehub/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import {
  DocumentDetailBackLink,
  DocumentDetailHeader,
} from '~/components/document-detail-header';
import { DocumentDetailSidebar } from '~/components/document-detail-sidebar';
import { DocumentDetailViewerPane } from '~/components/document-detail-viewer-pane';
import {
  DocumentsDeleteDialog,
  DocumentsRenameDialog,
} from '~/components/documents-page-dialogs';
import { RouteError } from '~/components/route-states';
import { Skeleton } from '~/components/ui/skeleton';
import { useToast } from '~/components/ui/toast';
import { useIsDemoAccount } from '~/hooks/use-auth';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import { documentsApi } from '~/lib/api/documents';
import { queryKeys } from '~/lib/api/query-keys';
import {
  documentVersionsQuery,
  organizationDetailQuery,
} from '~/lib/api/query-options';
import { useTrackDocument } from '~/lib/document-notifications';
import { pollingInterval } from '~/lib/document-polling';
import { useT } from '~/lib/i18n/hooks';
import { createTranslator } from '~/lib/i18n/translate';
import { pageHead } from '~/lib/seo';
import { documentTitleSchema } from '~/lib/validation';

export const Route = createFileRoute(
  '/_authenticated/organizations/$organizationId/documents_/$documentId',
)({
  validateSearch: (
    search: Record<string, unknown>,
  ): { page?: number; quote?: string; generation?: number } => {
    const generation = Number(search.generation);
    const raw = search.page;
    const page =
      typeof raw === 'number'
        ? raw
        : typeof raw === 'string'
          ? Number(raw)
          : Number.NaN;

    const quote =
      typeof search.quote === 'string' && search.quote.trim().length > 0
        ? search.quote
        : undefined;

    return {
      ...(Number.isInteger(page) && page > 0 ? { page } : {}),
      ...(quote ? { quote } : {}),
      ...(Number.isSafeInteger(generation) && generation > 0
        ? { generation }
        : {}),
    };
  },
  head: ({ match }) => {
    const t = createTranslator(match.context.locale);
    return pageHead({
      title: t('documentDetail.pageTitle'),
      description: t('documentDetail.pageDescription'),
    });
  },
  component: DocumentDetailPage,
});

const ACTIVE_STATUSES = new Set(['PENDING', 'PROCESSING']);

function DocumentDetailPage() {
  const t = useT();
  const trackDocument = useTrackDocument();
  const { organizationId, documentId } = Route.useParams();
  const { page, quote, generation } = Route.useSearch();
  const client = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const reportError = useReportError();
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTitle, setRenameTitle] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const organization = useQuery(organizationDetailQuery(organizationId));
  const capabilities = organization.data?.organization.capabilities ?? [];
  const canWriteDocuments = capabilities.includes('documents.write');
  const canDeleteDocuments = capabilities.includes('documents.delete');

  const detailKey = queryKeys.organizations.documents.detail(
    organizationId,
    documentId,
  );
  const document = useQuery({
    queryKey: detailKey,
    queryFn: () => documentsApi.detail(organizationId, documentId),
    refetchInterval: (currentQuery) =>
      pollingInterval(
        currentQuery.state.data ? [currentQuery.state.data.document] : [],
        typeof window !== 'undefined' &&
          window.document.visibilityState === 'visible',
      ),
  });
  const isDemoAccount = useIsDemoAccount();
  const isLockedSample =
    isDemoAccount && document.data?.document.isSample === true;
  const canWrite = canWriteDocuments && !isLockedSample;
  const canDelete = canDeleteDocuments && !isLockedSample;
  useEffect(() => {
    if (document.data && ACTIVE_STATUSES.has(document.data.document.status)) {
      trackDocument(document.data.document.id);
    }
  }, [document.data, trackDocument]);
  useQueryErrorToast(document.error, () => void document.refetch());

  const versions = useQuery({
    ...documentVersionsQuery(
      organizationId,
      documentId,
      document.data?.document.generation,
    ),
    enabled: document.data !== undefined,
  });
  useQueryErrorToast(versions.error, () => void versions.refetch());

  const selectedVersion = versions.data?.versions.find(
    (version) => version.generation === generation,
  );
  const previewContentType =
    selectedVersion?.contentType ?? document.data?.document.contentType ?? null;
  const originalAvailable =
    document.data !== undefined &&
    document.data.document.status !== 'PENDING' &&
    document.data.document.failureKind !== 'VERIFICATION';

  const download = useQuery({
    queryKey: queryKeys.organizations.documents.download(
      organizationId,
      documentId,
      generation ?? document.data?.document.generation,
    ),
    queryFn: () =>
      documentsApi.downloadUrl(organizationId, documentId, generation),
    enabled: originalAvailable,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const rename = useMutation({
    mutationFn: (title: string) =>
      documentsApi.rename(organizationId, documentId, { title }),
    onMutate: async (title) => {
      await client.cancelQueries({ queryKey: detailKey });
      const previous = client.getQueryData<DocumentDetailResponse>(detailKey);
      client.setQueryData<DocumentDetailResponse>(detailKey, (current) =>
        current
          ? { ...current, document: { ...current.document, title } }
          : current,
      );
      return { previous };
    },
    onSuccess: () => {
      toast({ variant: 'success', title: t('documents.renamed') });
      setRenameOpen(false);
    },
    onError: (error, _title, context) => {
      client.setQueryData(detailKey, context?.previous);
      reportError(error);
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: detailKey }),
        client.invalidateQueries({
          queryKey: queryKeys.organizations.documents.list(organizationId),
        }),
      ]),
  });

  const reprocess = useMutation({
    mutationFn: () => documentsApi.reprocess(organizationId, documentId),
    onSuccess: () => {
      toast({
        variant: 'success',
        title: t('documents.reprocessing'),
        description: t('documentDetail.reprocessingDescription'),
      });
      return client.invalidateQueries({
        queryKey: queryKeys.organizations.documents.detail(
          organizationId,
          documentId,
        ),
      });
    },
    onError: (error) => reportError(error),
  });

  const remove = useMutation({
    mutationFn: () => documentsApi.remove(organizationId, documentId),
    onSuccess: async () => {
      toast({
        variant: 'success',
        title: t('documents.deleted'),
        description: t('documentDetail.deletedDescription'),
      });
      await Promise.all([
        client.invalidateQueries({
          queryKey: queryKeys.organizations.documents.all(organizationId),
        }),
        client.invalidateQueries({
          queryKey: queryKeys.organizations.usage(organizationId),
        }),
      ]);
      await navigate({
        to: '/organizations/$organizationId/documents',
        params: { organizationId },
      });
    },
    onError: (error) => reportError(error),
  });

  async function handleOpenOriginal(
    event: MouseEvent<HTMLAnchorElement>,
  ): Promise<void> {
    const current = download.data;
    if (
      current === undefined ||
      Date.parse(current.expiresAt) - Date.now() > 60_000
    ) {
      return;
    }
    event.preventDefault();
    const tab = window.open('about:blank', '_blank');
    if (tab !== null) {
      tab.opener = null;
    }
    const refreshed = await download.refetch();
    if (refreshed.isError || refreshed.data === undefined) {
      tab?.close();
      return;
    }
    const url =
      page === undefined
        ? refreshed.data.url
        : `${refreshed.data.url}#page=${page}`;
    if (tab !== null) {
      tab.location.replace(url);
      return;
    }
    window.location.assign(url);
  }

  function handleOpenRename() {
    const title = document.data?.document.title;
    if (title === undefined) {
      return;
    }
    setRenameTitle(title);
    setRenameOpen(true);
  }

  async function handleRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rename.isPending) {
      return;
    }
    const result = documentTitleSchema(t).safeParse({ title: renameTitle });
    if (!result.success) {
      reportError(
        new Error(
          result.error.issues[0]?.message ?? t('validation.titleRequired'),
        ),
      );
      return;
    }
    try {
      await rename.mutateAsync(result.data.title);
    } catch {
      return;
    }
  }

  if (document.isPending) {
    return <DocumentDetailSkeleton />;
  }

  if (document.isError) {
    return (
      <div className="space-y-6">
        <DocumentDetailBackLink organizationId={organizationId} />
        <RouteError
          title={t('documentDetail.loadError')}
          onRetry={() => void document.refetch()}
        />
      </div>
    );
  }

  const entry = document.data.document;
  const isReady = entry.status === 'READY';

  return (
    <div className="space-y-6">
      <DocumentDetailBackLink organizationId={organizationId} />

      <DocumentDetailHeader
        organizationId={organizationId}
        documentId={documentId}
        entry={entry}
        isReady={isReady}
        downloadUrl={download.data?.url}
        page={page}
        canWrite={canWrite}
        canDelete={canDelete}
        onOpenOriginal={(event) => void handleOpenOriginal(event)}
        onOpenRename={handleOpenRename}
        onOpenDelete={() => setDeleteOpen(true)}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <DocumentDetailViewerPane
          organizationId={organizationId}
          documentId={documentId}
          entry={entry}
          isReady={isReady}
          generation={generation}
          page={page}
          quote={quote}
          previewContentType={previewContentType}
          originalAvailable={originalAvailable}
          downloadUrl={download.data?.url}
          downloadUpdatedAt={download.dataUpdatedAt}
          downloadError={download.isError}
          canWrite={canWrite}
          canDelete={canDelete}
          reprocessing={reprocess.isPending}
          onReprocess={() => reprocess.mutate()}
          onOpenDelete={() => setDeleteOpen(true)}
          onRetryDownload={() => void download.refetch()}
        />

        <DocumentDetailSidebar
          organizationId={organizationId}
          documentId={documentId}
          entry={entry}
          generation={generation}
          versions={versions.data?.versions ?? []}
          canWrite={canWrite}
          isReady={isReady}
        />
      </div>

      <DocumentsRenameDialog
        open={renameOpen}
        title={renameTitle}
        saving={rename.isPending}
        inputId="detail-rename-title"
        onTitleChange={setRenameTitle}
        onClose={() => setRenameOpen(false)}
        onSubmit={handleRename}
      />

      <DocumentsDeleteDialog
        target={deleteOpen ? entry : null}
        deleting={remove.isPending}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => remove.mutate()}
      />
    </div>
  );
}

function DocumentDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-5 w-32" />
      <div className="flex items-start gap-4">
        <Skeleton className="size-12 rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-[32rem] w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    </div>
  );
}
