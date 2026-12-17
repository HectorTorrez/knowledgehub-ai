import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { useToast } from '~/components/ui/toast';
import { useReportError } from '~/hooks/use-error-toast';
import { documentsApi, uploadFileToDocument } from '~/lib/api/documents';
import { queryKeys } from '~/lib/api/query-keys';
import { useTrackDocument } from '~/lib/document-notifications';
import { useLocale, useT } from '~/lib/i18n/hooks';
import {
  titleFromFileName,
  uploadRejectionMessage,
  validateUploadFile,
} from '~/lib/upload-validation';
import { isValidImportUrl, urlImportErrorMessage } from '~/lib/url-import';
import { documentTitleSchema } from '~/lib/validation';

export type UploadStatus = 'queued' | 'uploading' | 'completed' | 'failed';

export interface UploadItem {
  id: string;
  file: File;
  status: UploadStatus;
  progress: number;
  error?: string;
}

function fileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name: unknown }).name === 'AbortError'
  );
}

function messageOf(error: unknown, t: ReturnType<typeof useT>): string {
  return error instanceof Error ? error.message : t('documents.uploadFailed');
}

export function useDocumentsUpload(
  organizationId: string,
  collectionId: string,
) {
  const t = useT();
  const locale = useLocale();
  const client = useQueryClient();
  const { toast } = useToast();
  const reportError = useReportError();
  const trackDocument = useTrackDocument();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [importMode, setImportMode] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importTitle, setImportTitle] = useState('');
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const [uploadItems, setUploadItems] = useState<UploadItem[]>([]);
  const [uploadCollectionIds, setUploadCollectionIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const uploadAbortRef = useRef<AbortController | null>(null);

  function updateUploadItem(id: string, patch: Partial<UploadItem>) {
    setUploadItems((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function handleUploadOpenChange(open: boolean) {
    if ((uploading || importing) && !open) {
      return;
    }
    setUploadOpen(open);
    if (open) {
      setUploadCollectionIds(collectionId === 'all' ? [] : [collectionId]);
      return;
    }
    setUploadItems([]);
    setUploadCollectionIds([]);
    setImportMode(false);
    setImportUrl('');
    setImportTitle('');
    setImportError('');
  }

  async function addFiles(next: File[]) {
    const seen = new Set(uploadItems.map((item) => fileKey(item.file)));
    const unique = next.filter((file) => {
      const key = fileKey(file);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const checked = await Promise.all(
      unique.map(async (file) => ({
        file,
        result: await validateUploadFile(file),
      })),
    );
    const rejected = checked.filter((entry) => !entry.result.ok);
    const accepted = checked.filter((entry) => entry.result.ok);

    if (rejected.length > 0) {
      reportError(
        new Error(
          rejected
            .map(
              (entry) =>
                `${entry.file.name}: ${
                  entry.result.ok
                    ? ''
                    : uploadRejectionMessage(entry.result.reason, t, locale)
                }`,
            )
            .join('\n'),
        ),
      );
    }

    if (accepted.length > 0) {
      setUploadItems((items) => [
        ...items,
        ...accepted.map(({ file }) => ({
          id: `${fileKey(file)}:${crypto.randomUUID()}`,
          file,
          status: 'queued' as const,
          progress: 0,
        })),
      ]);
    }
  }

  async function processUploadItem(
    item: UploadItem,
    controller: AbortController,
  ): Promise<'ok' | 'failed' | 'aborted'> {
    if (controller.signal.aborted) {
      updateUploadItem(item.id, {
        status: 'failed',
        error: t('documents.uploadCancelled'),
      });
      return 'aborted';
    }
    updateUploadItem(item.id, {
      status: 'uploading',
      progress: 0,
      error: undefined,
    });
    const validation = await validateUploadFile(item.file);
    if (!validation.ok) {
      updateUploadItem(item.id, {
        status: 'failed',
        error: uploadRejectionMessage(validation.reason, t, locale),
      });
      return 'failed';
    }
    try {
      const uploaded = await uploadFileToDocument(
        organizationId,
        titleFromFileName(item.file.name, t('upload.untitled')),
        item.file,
        {
          contentType: validation.contentType,
          collectionIds: uploadCollectionIds,
          signal: controller.signal,
          onProgress: (fraction) =>
            updateUploadItem(item.id, { progress: fraction }),
        },
      );
      trackDocument(uploaded.document.id);
      updateUploadItem(item.id, { status: 'completed', progress: 1 });
      return 'ok';
    } catch (error) {
      const aborted = isAbortError(error);
      updateUploadItem(item.id, {
        status: 'failed',
        error: aborted ? t('documents.uploadCancelled') : messageOf(error, t),
      });
      return aborted ? 'aborted' : 'failed';
    }
  }

  async function startUpload(targets?: UploadItem[]) {
    const queue = (targets ?? uploadItems).filter(
      (item) => item.status === 'queued' || item.status === 'failed',
    );
    if (queue.length === 0 || uploading) {
      return;
    }

    const controller = new AbortController();
    uploadAbortRef.current = controller;
    setUploading(true);
    setUploadItems((items) =>
      items.map((item) =>
        queue.some((entry) => entry.id === item.id)
          ? { ...item, status: 'queued', progress: 0, error: undefined }
          : item,
      ),
    );

    let failures = 0;
    try {
      for (const item of queue) {
        const outcome = await processUploadItem(item, controller);
        if (outcome !== 'ok') {
          failures += 1;
        }
        if (outcome === 'aborted') {
          break;
        }
      }
    } finally {
      uploadAbortRef.current = null;
      setUploading(false);
    }

    await Promise.all([
      client.invalidateQueries({
        queryKey: queryKeys.organizations.documents.all(organizationId),
      }),
      client.invalidateQueries({
        queryKey: queryKeys.organizations.collections(organizationId),
      }),
    ]);

    if (failures === 0) {
      toast({
        variant: 'success',
        title: t('documents.uploaded', { count: queue.length }),
        description: t('documents.queuedForProcessing'),
      });
      setUploadItems([]);
      setUploadCollectionIds([]);
      setUploadOpen(false);
      return;
    }

    setUploadItems((items) =>
      items.filter((item) => item.status !== 'completed'),
    );
    toast({
      variant: 'error',
      title: t('documents.partialTitle', {
        uploaded: queue.length - failures,
        failed: failures,
      }),
      description: t('documents.partialDescription'),
    });
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading) {
      return;
    }
    if (uploadItems.length === 0) {
      reportError(new Error(t('documents.chooseFile')));
      return;
    }
    await startUpload();
  }

  async function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (importing) {
      return;
    }
    const url = importUrl.trim();
    if (!isValidImportUrl(url)) {
      setImportError(t('documents.urlInvalid'));
      return;
    }
    if (importTitle.trim()) {
      const result = documentTitleSchema(t).safeParse({ title: importTitle });
      if (!result.success) {
        setImportError(
          result.error.issues[0]?.message ?? t('documents.urlImportFailed'),
        );
        return;
      }
    }
    setImporting(true);
    setImportError('');
    try {
      const result = await documentsApi.importFromUrl(organizationId, {
        url,
        ...(importTitle.trim() ? { title: importTitle.trim() } : {}),
      });
      trackDocument(result.document.id);
      await client.invalidateQueries({
        queryKey: queryKeys.organizations.documents.list(organizationId),
      });
      toast({ variant: 'success', title: t('documents.urlImportSuccess') });
      setUploadOpen(false);
      setUploadItems([]);
      setUploadCollectionIds([]);
      setImportMode(false);
      setImportUrl('');
      setImportTitle('');
      setImportError('');
    } catch (error) {
      setImportError(urlImportErrorMessage(error, t));
    } finally {
      setImporting(false);
    }
  }

  function removeUploadItem(id: string) {
    setUploadItems((items) => items.filter((entry) => entry.id !== id));
  }

  function cancelUpload() {
    uploadAbortRef.current?.abort();
  }

  return {
    uploadOpen,
    setUploadOpen,
    importMode,
    setImportMode,
    importUrl,
    setImportUrl,
    importTitle,
    setImportTitle,
    importError,
    importing,
    uploadItems,
    uploadCollectionIds,
    setUploadCollectionIds,
    uploading,
    handleUploadOpenChange,
    addFiles,
    handleUpload,
    handleImport,
    removeUploadItem,
    cancelUpload,
  };
}
