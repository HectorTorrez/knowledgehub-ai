import type {
  DocumentReview,
  DocumentSummary,
} from '@knowledgehub/shared-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { documentsApi } from '~/lib/api/documents';
import { queryKeys } from '~/lib/api/query-keys';
import { formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';
import { useReportError } from '~/hooks/use-error-toast';
import { DatePicker } from './date-picker';
import { MemberPicker, type MemberOption } from './member-picker';
import { memberDisplayName } from '~/lib/member-name';
import {
  DocumentDetailRow,
  DocumentDetailSection,
} from './document-detail-section';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Label } from './ui/label';

export function DocumentReviewBadge({ review }: { review?: DocumentReview }) {
  const t = useT();
  return review?.overdue ? (
    <Badge variant="destructive">{t('documentReview.overdue')}</Badge>
  ) : null;
}

export function DocumentReviewEditor({
  organizationId,
  document,
  canWrite,
}: {
  organizationId: string;
  document: DocumentSummary;
  canWrite: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const id = useId();
  const client = useQueryClient();
  const reportError = useReportError();
  const currentOwner = document.review?.owner;
  const [owner, setOwner] = useState<MemberOption | null>(
    currentOwner
      ? { userId: currentOwner.userId, name: memberDisplayName(currentOwner) }
      : null,
  );
  const [dueDate, setDueDate] = useState(document.review?.dueDate ?? '');
  const update = useMutation({
    mutationFn: (markReviewed: boolean) =>
      documentsApi.updateReview(organizationId, document.id, {
        ownerId: owner?.userId ?? null,
        dueDate: markReviewed ? null : dueDate || null,
        markReviewed,
      }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({
          queryKey: queryKeys.organizations.documents.detail(
            organizationId,
            document.id,
          ),
        }),
        client.invalidateQueries({
          queryKey: queryKeys.organizations.documents.list(organizationId),
        }),
      ]),
    onError: (error) => reportError(error),
  });
  const review = document.review;
  const ownerName = review?.owner
    ? `${review.owner.firstName} ${review.owner.lastName}`
    : t('documentReview.unassigned');

  return (
    <DocumentDetailSection title={t('documentDetail.review')}>
      {review?.lastReviewedAt ? (
        <p className="text-xs text-muted-foreground">
          {t('documentReview.reviewed', {
            date: formatDateTime(review.lastReviewedAt, locale),
          })}
        </p>
      ) : null}
      {canWrite ? (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            update.mutate(false);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-owner`}>{t('documentReview.owner')}</Label>
            <MemberPicker
              id={`${id}-owner`}
              organizationId={organizationId}
              value={owner}
              onChange={setOwner}
              noneLabel={t('documentReview.unassigned')}
              className="sm:h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-date`}>{t('documentReview.dueDate')}</Label>
            <DatePicker
              id={`${id}-date`}
              ariaLabel={t('documentReview.dueDate')}
              value={dueDate}
              onChange={setDueDate}
              max={new Date(new Date().getFullYear() + 10, 11, 31)}
              className="h-10 sm:w-full"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              type="submit"
              variant="outline"
              disabled={update.isPending}
            >
              {t('common.save')}
            </Button>
            <Button
              size="sm"
              type="button"
              variant="ghost"
              disabled={update.isPending || document.status !== 'READY'}
              onClick={() => update.mutate(true)}
            >
              {t('documentReview.markReviewed')}
            </Button>
          </div>
        </form>
      ) : (
        <dl className="space-y-2">
          <DocumentDetailRow label={t('documentReview.owner')}>
            {ownerName}
          </DocumentDetailRow>
          <DocumentDetailRow label={t('documentReview.dueDate')}>
            {review?.dueDate ?? '—'}
          </DocumentDetailRow>
        </dl>
      )}
    </DocumentDetailSection>
  );
}
