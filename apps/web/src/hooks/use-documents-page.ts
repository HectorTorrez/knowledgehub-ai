import type {
  DocumentListResponse,
  DocumentStatus,
  DocumentSummary,
} from '@knowledgehub/shared-types';
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState, type FormEvent } from 'react';
import {
  ALL_STATUSES,
  type DocumentOrder,
  type StatusFilter,
} from '~/components/documents-page-filters';
import { useToast } from '~/components/ui/toast';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import {
  organizationCollectionsQuery,
  organizationDetailQuery,
} from '~/lib/api/query-options';
import { documentsApi } from '~/lib/api/documents';
import { queryKeys } from '~/lib/api/query-keys';
import { useTrackDocument } from '~/lib/document-notifications';
import { pollingInterval } from '~/lib/document-polling';
import { useT } from '~/lib/i18n/hooks';
import { documentTitleSchema } from '~/lib/validation';

const SEARCH_DEBOUNCE_MS = 300;
const EMPTY_SELECTION: ReadonlySet<string> = new Set();

export interface DocumentsPageSearch {
  q?: string;
  status?: DocumentStatus;
  collection?: string;
  order?: 'createdAt_asc';
}

const DOCUMENT_STATUSES: readonly DocumentStatus[] = [
  'READY',
  'PROCESSING',
  'PENDING',
  'FAILED',
];

export function parseDocumentsPageSearch(
  search: Record<string, unknown>,
): DocumentsPageSearch {
  const status = DOCUMENT_STATUSES.find((value) => value === search.status);
  return {
    ...(typeof search.q === 'string' && search.q ? { q: search.q } : {}),
    ...(status ? { status } : {}),
    ...(typeof search.collection === 'string' && search.collection
      ? { collection: search.collection }
      : {}),
    ...(search.order === 'createdAt_asc' ? { order: search.order } : {}),
  };
}

export function useDocumentsQueries(
  organizationId: string,
  search: DocumentsPageSearch,
  onSearchChange: (change: DocumentsPageSearch) => void,
) {
  const trackDocument = useTrackDocument();
  const query = search.q ?? '';
  const statusFilter: StatusFilter = search.status ?? ALL_STATUSES;
  const collectionId = search.collection ?? 'all';
  const order: DocumentOrder = search.order ?? 'createdAt_desc';
  const [queryDraft, setQueryDraft] = useState(query);
  const applyQuery = useEffectEvent((q: string) => {
    if (q !== query) onSearchChange({ q: q || undefined });
  });
  const selectionKey = JSON.stringify([
    organizationId,
    query,
    statusFilter,
    collectionId,
    order,
  ]);
  const [selectionState, setSelectionState] = useState<{
    key: string;
    ids: ReadonlySet<string>;
  }>(() => ({ key: selectionKey, ids: EMPTY_SELECTION }));
  const selectedIds =
    selectionState.key === selectionKey ? selectionState.ids : EMPTY_SELECTION;

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      applyQuery(queryDraft.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
  }, [queryDraft]);

  const organization = useQuery(organizationDetailQuery(organizationId));
  const canWrite =
    organization.data?.organization.capabilities.includes('documents.write') ??
    false;

  const collections = useQuery(organizationCollectionsQuery(organizationId));

  const filters = {
    ...(query.length > 0 ? { q: query } : {}),
    ...(statusFilter === ALL_STATUSES ? {} : { status: statusFilter }),
    order,
    ...(collectionId === 'all' ? {} : { collectionId }),
  };
  const hasFilters =
    collectionId !== 'all' ||
    query.length > 0 ||
    statusFilter !== ALL_STATUSES ||
    order !== 'createdAt_desc';

  const documents = useInfiniteQuery({
    queryKey: queryKeys.organizations.documents.list(organizationId, filters),
    queryFn: ({ pageParam }) =>
      documentsApi.list(organizationId, { cursor: pageParam, ...filters }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    refetchInterval: (currentQuery) =>
      pollingInterval(
        currentQuery.state.data?.pages.flatMap((page) => page.documents) ?? [],
        typeof document !== 'undefined' &&
          document.visibilityState === 'visible',
      ),
  });

  useEffect(() => {
    for (const page of documents.data?.pages ?? []) {
      for (const item of page.documents) {
        if (item.status === 'PENDING' || item.status === 'PROCESSING') {
          trackDocument(item.id);
        }
      }
    }
  }, [documents.data, trackDocument]);

  useQueryErrorToast(documents.error, () => void documents.refetch());
  useQueryErrorToast(collections.error, () => void collections.refetch());

  const rows = documents.data?.pages.flatMap((page) => page.documents) ?? [];
  const hasDocuments = rows.length > 0;
  const selectedRows = rows.filter((row) => selectedIds.has(row.id));
  const allSelected = hasDocuments && selectedRows.length === rows.length;

  function toggleSelected(documentId: string) {
    setSelectionState((current) => {
      const base = current.key === selectionKey ? current.ids : EMPTY_SELECTION;
      const next = new Set(base);
      if (next.has(documentId)) {
        next.delete(documentId);
      } else {
        next.add(documentId);
      }
      return { key: selectionKey, ids: next };
    });
  }

  function toggleAll() {
    setSelectionState({
      key: selectionKey,
      ids: allSelected ? EMPTY_SELECTION : new Set(rows.map((row) => row.id)),
    });
  }

  function clearSelection() {
    setSelectionState({ key: selectionKey, ids: EMPTY_SELECTION });
  }

  function setStatusFilter(value: StatusFilter) {
    onSearchChange({ status: value === ALL_STATUSES ? undefined : value });
  }

  function setCollectionId(value: string) {
    onSearchChange({ collection: value === 'all' ? undefined : value });
  }

  function setOrder(value: DocumentOrder) {
    onSearchChange({ order: value === 'createdAt_asc' ? value : undefined });
  }

  function resetFilters() {
    setQueryDraft('');
    onSearchChange({
      q: undefined,
      status: undefined,
      collection: undefined,
      order: undefined,
    });
  }

  function clearSearch() {
    setQueryDraft('');
    onSearchChange({ q: undefined });
  }

  return {
    canWrite,
    collections,
    documents,
    rows,
    hasDocuments,
    hasFilters,
    queryDraft,
    setQueryDraft,
    clearSearch,
    statusFilter,
    setStatusFilter,
    collectionId,
    setCollectionId,
    order,
    setOrder,
    resetFilters,
    selectedIds,
    selectedRows,
    allSelected,
    toggleSelected,
    toggleAll,
    clearSelection,
  };
}

export function useDocumentsMutations(organizationId: string) {
  const t = useT();
  const client = useQueryClient();
  const { toast } = useToast();
  const reportError = useReportError();
  const [renameTarget, setRenameTarget] = useState<DocumentSummary | null>(
    null,
  );
  const [renameTitle, setRenameTitle] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DocumentSummary | null>(
    null,
  );

  const documentsListPrefix =
    queryKeys.organizations.documents.list(organizationId);

  const rename = useMutation({
    mutationFn: (input: { documentId: string; title: string }) =>
      documentsApi.rename(organizationId, input.documentId, {
        title: input.title,
      }),
    onMutate: async (input) => {
      await client.cancelQueries({ queryKey: documentsListPrefix });
      const previous = client.getQueriesData<
        InfiniteData<DocumentListResponse>
      >({ queryKey: documentsListPrefix });
      client.setQueriesData<InfiniteData<DocumentListResponse>>(
        { queryKey: documentsListPrefix },
        (current) =>
          current
            ? {
                ...current,
                pages: current.pages.map((page) => ({
                  ...page,
                  documents: page.documents.map((doc) =>
                    doc.id === input.documentId
                      ? { ...doc, title: input.title }
                      : doc,
                  ),
                })),
              }
            : current,
      );
      return { previous };
    },
    onError: (error, _input, context) => {
      for (const [key, data] of context?.previous ?? []) {
        client.setQueryData(key, data);
      }
      reportError(error);
    },
    onSettled: () =>
      client.invalidateQueries({
        queryKey: queryKeys.organizations.documents.all(organizationId),
      }),
  });

  const reprocess = useMutation({
    mutationFn: (documentId: string) =>
      documentsApi.reprocess(organizationId, documentId),
    onSuccess: () => {
      toast({
        variant: 'success',
        title: t('documents.reprocessing'),
        description: t('documents.reprocessingDescription'),
      });
      return client.invalidateQueries({
        queryKey: queryKeys.organizations.documents.all(organizationId),
      });
    },
    onError: (error) => reportError(error),
  });

  const remove = useMutation({
    mutationFn: (documentId: string) =>
      documentsApi.remove(organizationId, documentId),
    onMutate: async (documentId) => {
      await client.cancelQueries({ queryKey: documentsListPrefix });
      const previous = client.getQueriesData<
        InfiniteData<DocumentListResponse>
      >({ queryKey: documentsListPrefix });
      client.setQueriesData<InfiniteData<DocumentListResponse>>(
        { queryKey: documentsListPrefix },
        (current) =>
          current
            ? {
                ...current,
                pages: current.pages.map((page) => ({
                  ...page,
                  documents: page.documents.filter(
                    (doc) => doc.id !== documentId,
                  ),
                })),
              }
            : current,
      );
      return { previous };
    },
    onError: (error, _documentId, context) => {
      for (const [key, data] of context?.previous ?? []) {
        client.setQueryData(key, data);
      }
      reportError(error);
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({
          queryKey: queryKeys.organizations.documents.all(organizationId),
        }),
        client.invalidateQueries({
          queryKey: queryKeys.organizations.usage(organizationId),
        }),
      ]),
  });

  function openRename(document: DocumentSummary) {
    setRenameTarget(document);
    setRenameTitle(document.title);
  }

  async function handleRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!renameTarget || rename.isPending) {
      return;
    }
    const result = documentTitleSchema(t).safeParse({ title: renameTitle });
    if (!result.success) {
      reportError(
        new Error(
          result.error.issues[0]?.message ?? t('validation.invalidInput'),
        ),
      );
      return;
    }
    try {
      await rename.mutateAsync({
        documentId: renameTarget.id,
        title: result.data.title,
      });
      toast({ variant: 'success', title: t('documents.renamed') });
      setRenameTarget(null);
    } catch {
      return;
    }
  }

  async function handleDelete() {
    if (!deleteTarget || remove.isPending) {
      return;
    }
    try {
      await remove.mutateAsync(deleteTarget.id);
      toast({
        variant: 'success',
        title: t('documents.deleted'),
        description: t('documents.deletedDescription', {
          title: deleteTarget.title,
        }),
      });
      setDeleteTarget(null);
    } catch {
      return;
    }
  }

  return {
    renameTarget,
    setRenameTarget,
    renameTitle,
    setRenameTitle,
    deleteTarget,
    setDeleteTarget,
    rename,
    reprocess,
    remove,
    openRename,
    handleRename,
    handleDelete,
  };
}
