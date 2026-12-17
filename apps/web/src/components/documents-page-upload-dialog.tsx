import type { FormEvent } from 'react';
import { CircleCheck, TriangleAlert, X } from 'lucide-react';
import { DocumentMultiSelect } from '~/components/document-multi-select';
import { FileDropzone } from '~/components/file-dropzone';
import { Button } from '~/components/ui/button';
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Progress } from '~/components/ui/progress';
import { Spinner } from '~/components/ui/spinner';
import type { UploadItem } from '~/hooks/use-documents-upload';
import { formatBytes } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';
import { MAX_PROCESSABLE_UPLOAD_BYTES } from '~/lib/upload-validation';
import { ALLOWED_UPLOAD_CONTENT_TYPES } from '~/lib/validation';

const ACCEPTED_FILE_TYPES = [
  ...ALLOWED_UPLOAD_CONTENT_TYPES,
  '.pdf',
  '.docx',
  '.pptx',
  '.xlsx',
  '.html',
  '.htm',
  '.txt',
  '.text',
  '.md',
  '.markdown',
].join(',');

export interface DocumentsUploadDialogContentProps {
  canWrite: boolean;
  collections: ReadonlyArray<{ id: string; name: string }>;
  importMode: boolean;
  onImportModeChange: (value: boolean) => void;
  importUrl: string;
  onImportUrlChange: (value: string) => void;
  importTitle: string;
  onImportTitleChange: (value: string) => void;
  importError: string;
  importing: boolean;
  onImportSubmit: (event: FormEvent<HTMLFormElement>) => void;
  uploadItems: UploadItem[];
  uploadCollectionIds: string[];
  onUploadCollectionIdsChange: (ids: string[]) => void;
  uploading: boolean;
  onFilesAdd: (files: File[]) => void;
  onRemoveItem: (id: string) => void;
  onCancelUpload: () => void;
  onUploadSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function DocumentsUploadDialogContent({
  canWrite,
  collections,
  importMode,
  onImportModeChange,
  importUrl,
  onImportUrlChange,
  importTitle,
  onImportTitleChange,
  importError,
  importing,
  onImportSubmit,
  uploadItems,
  uploadCollectionIds,
  onUploadCollectionIdsChange,
  uploading,
  onFilesAdd,
  onRemoveItem,
  onCancelUpload,
  onUploadSubmit,
  onClose,
}: Readonly<DocumentsUploadDialogContentProps>) {
  const t = useT();
  const locale = useLocale();

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{t('documents.uploadTitle')}</DialogTitle>
        <DialogDescription>
          {t('documents.uploadDescription', {
            size: formatBytes(MAX_PROCESSABLE_UPLOAD_BYTES, locale),
          })}
        </DialogDescription>
      </DialogHeader>
      <div className="flex gap-2">
        <Button
          type="button"
          variant={importMode ? 'outline' : 'default'}
          disabled={uploading || importing}
          onClick={() => onImportModeChange(false)}
        >
          {t('documents.uploadFile')}
        </Button>
        <Button
          type="button"
          variant={importMode ? 'default' : 'outline'}
          disabled={uploading || importing}
          onClick={() => onImportModeChange(true)}
        >
          {t('documents.importUrl')}
        </Button>
      </div>
      {importMode ? (
        <ImportUrlForm
          canWrite={canWrite}
          importUrl={importUrl}
          onImportUrlChange={onImportUrlChange}
          importTitle={importTitle}
          onImportTitleChange={onImportTitleChange}
          importError={importError}
          importing={importing}
          onSubmit={onImportSubmit}
          onClose={onClose}
        />
      ) : (
        <UploadFilesForm
          canWrite={canWrite}
          collections={collections}
          uploadItems={uploadItems}
          uploadCollectionIds={uploadCollectionIds}
          onUploadCollectionIdsChange={onUploadCollectionIdsChange}
          uploading={uploading}
          onFilesAdd={onFilesAdd}
          onRemoveItem={onRemoveItem}
          onCancelUpload={onCancelUpload}
          onSubmit={onUploadSubmit}
          onClose={onClose}
        />
      )}
    </DialogContent>
  );
}

function ImportUrlForm({
  canWrite,
  importUrl,
  onImportUrlChange,
  importTitle,
  onImportTitleChange,
  importError,
  importing,
  onSubmit,
  onClose,
}: Readonly<{
  canWrite: boolean;
  importUrl: string;
  onImportUrlChange: (value: string) => void;
  importTitle: string;
  onImportTitleChange: (value: string) => void;
  importError: string;
  importing: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}>) {
  const t = useT();

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="import-url">{t('documents.urlLabel')}</Label>
        <Input
          id="import-url"
          type="url"
          value={importUrl}
          onChange={(event) => onImportUrlChange(event.target.value)}
          disabled={importing}
          aria-invalid={!!importError}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="import-title">{t('documents.urlTitle')}</Label>
        <Input
          id="import-title"
          value={importTitle}
          onChange={(event) => onImportTitleChange(event.target.value)}
          disabled={importing}
        />
      </div>
      {importError ? (
        <p role="alert" className="text-sm text-destructive">
          {importError}
        </p>
      ) : null}
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={importing}
          onClick={onClose}
        >
          {t('documents.close')}
        </Button>
        <Button type="submit" disabled={importing || !canWrite}>
          {importing ? (
            <>
              <Spinner />
              {t('documents.urlImporting')}
            </>
          ) : (
            t('documents.importUrl')
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

function UploadFilesForm({
  canWrite,
  collections,
  uploadItems,
  uploadCollectionIds,
  onUploadCollectionIdsChange,
  uploading,
  onFilesAdd,
  onRemoveItem,
  onCancelUpload,
  onSubmit,
  onClose,
}: Readonly<{
  canWrite: boolean;
  collections: ReadonlyArray<{ id: string; name: string }>;
  uploadItems: UploadItem[];
  uploadCollectionIds: string[];
  onUploadCollectionIdsChange: (ids: string[]) => void;
  uploading: boolean;
  onFilesAdd: (files: File[]) => void;
  onRemoveItem: (id: string) => void;
  onCancelUpload: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}>) {
  const t = useT();
  const pendingCount = uploadItems.filter(
    (item) => item.status === 'queued' || item.status === 'failed',
  ).length;
  const hasFailed = uploadItems.some((item) => item.status === 'failed');

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FileDropzone
        accept={ACCEPTED_FILE_TYPES}
        files={uploadItems.map((item) => item.file)}
        disabled={uploading || !canWrite}
        onFilesAdd={onFilesAdd}
      />

      <DocumentMultiSelect
        disabled={uploading}
        label={t('documents.uploadCollections')}
        emptyLabel={t('documents.uploadNoCollection')}
        documents={collections.map((collection) => ({
          id: collection.id,
          title: collection.name,
        }))}
        selectedIds={uploadCollectionIds}
        onChange={onUploadCollectionIdsChange}
      />

      {uploadItems.length > 0 ? (
        <ul className="max-h-40 space-y-2 overflow-y-auto sm:max-h-56">
          {uploadItems.map((item) => (
            <UploadQueueItem
              key={item.id}
              item={item}
              onRemove={() => onRemoveItem(item.id)}
            />
          ))}
        </ul>
      ) : null}

      <DialogFooter>
        {uploading ? (
          <Button type="button" variant="outline" onClick={onCancelUpload}>
            {t('documents.cancelUpload')}
          </Button>
        ) : (
          <Button type="button" variant="outline" onClick={onClose}>
            {t('documents.close')}
          </Button>
        )}
        <Button type="submit" disabled={uploading || pendingCount === 0}>
          {uploading ? (
            <>
              <Spinner />
              {t('documents.uploading')}
            </>
          ) : hasFailed ? (
            t('documents.retryFailed')
          ) : (
            t('documents.uploadCount', { count: uploadItems.length })
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

function UploadQueueItem({
  item,
  onRemove,
}: Readonly<{ item: UploadItem; onRemove: () => void }>) {
  const t = useT();
  const locale = useLocale();
  const percent = Math.round(item.progress * 100);

  return (
    <li className="rounded-md border px-3 py-2 text-sm">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate" title={item.file.name}>
          {item.file.name}
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {formatBytes(item.file.size, locale)}
        </span>
        {item.status === 'completed' ? (
          <CircleCheck className="size-4 shrink-0 text-success" />
        ) : null}
        {item.status === 'failed' ? (
          <TriangleAlert className="size-4 shrink-0 text-destructive" />
        ) : null}
        {item.status !== 'uploading' ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-10 sm:size-7"
            aria-label={t('documents.removeFile', { name: item.file.name })}
            onClick={onRemove}
          >
            <X className="size-3.5" />
          </Button>
        ) : null}
      </div>

      {item.status === 'uploading' ? (
        <div className="mt-2 space-y-1">
          <Progress
            value={percent}
            className="h-1.5"
            aria-label={t('documents.uploadingFile', { name: item.file.name })}
          />
          <p className="text-xs text-muted-foreground">
            {t('documents.uploadingPercent', { percent })}
          </p>
        </div>
      ) : null}

      {item.status === 'queued' ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {t('documents.queued')}
        </p>
      ) : null}

      {item.status === 'failed' && item.error ? (
        <p className="mt-1 text-xs text-destructive">{item.error}</p>
      ) : null}
    </li>
  );
}
