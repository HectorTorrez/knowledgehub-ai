import type { ComponentProps } from 'react';
import { DocumentCollections } from '~/components/document-collections';
import type { DocumentDetailEntry } from '~/components/document-detail-header';
import {
  DocumentDetailRow,
  DocumentDetailSection,
} from '~/components/document-detail-section';
import { DocumentReviewEditor } from '~/components/document-review';
import { DocumentVersions } from '~/components/document-versions';
import { RefreshDocumentSource } from '~/components/refresh-document-source';
import { documentContentTypeLabel } from '~/lib/document-display';
import { formatBytes, formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';

type VersionsList = ComponentProps<typeof DocumentVersions>['versions'];

export function DocumentDetailSidebar({
  organizationId,
  documentId,
  entry,
  generation,
  versions,
  canWrite,
  isReady,
}: Readonly<{
  organizationId: string;
  documentId: string;
  entry: DocumentDetailEntry;
  generation?: number;
  versions: VersionsList;
  canWrite: boolean;
  isReady: boolean;
}>) {
  const t = useT();
  const locale = useLocale();

  return (
    <aside className="divide-y rounded-xl border bg-card">
      <DocumentDetailSection title={t('documentDetail.details')}>
        <dl className="space-y-2">
          <DocumentDetailRow label={t('documentDetail.originalFile')}>
            <span title={entry.originalFileName ?? undefined}>
              {entry.originalFileName ?? t('documents.uploadPending')}
            </span>
          </DocumentDetailRow>
          <DocumentDetailRow label={t('documentDetail.contentType')}>
            {documentContentTypeLabel(entry.contentType, t)}
          </DocumentDetailRow>
          <DocumentDetailRow label={t('documentDetail.size')}>
            {entry.sizeBytes === null
              ? '—'
              : formatBytes(entry.sizeBytes, locale)}
          </DocumentDetailRow>
          <DocumentDetailRow label={t('documentDetail.uploaded')}>
            {formatDateTime(entry.createdAt, locale)}
          </DocumentDetailRow>
          <DocumentDetailRow label={t('documentDetail.lastUpdated')}>
            {formatDateTime(entry.updatedAt, locale)}
          </DocumentDetailRow>
        </dl>
      </DocumentDetailSection>
      <DocumentCollections
        organizationId={organizationId}
        document={entry}
        canWrite={canWrite}
      />
      {entry.sourceUrl ? (
        <RefreshDocumentSource
          organizationId={organizationId}
          documentId={documentId}
          sourceUrl={entry.sourceUrl}
          checkedAt={entry.sourceCheckedAt}
          canRefresh={canWrite && isReady}
        />
      ) : null}
      <DocumentReviewEditor
        key={`${entry.id}-${entry.updatedAt}`}
        organizationId={organizationId}
        document={entry}
        canWrite={canWrite}
      />
      <DocumentVersions
        organizationId={organizationId}
        documentId={documentId}
        generation={generation}
        currentGeneration={entry.generation}
        versions={versions}
        canReplace={canWrite && isReady}
      />
    </aside>
  );
}
