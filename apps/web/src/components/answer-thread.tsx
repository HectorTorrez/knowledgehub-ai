import type { AnswerSummary } from '@knowledgehub/shared-types';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ChevronDown, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AnswerActions, AnswerFeedback } from '~/components/answer-actions';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import { answersApi } from '~/lib/api/answers';
import { queryKeys } from '~/lib/api/query-keys';
import { formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';
import { cn } from '~/lib/utils';
import {
  AnswerBody,
  InsufficientEvidence,
  PartialAnswerNotice,
  SourcesList,
} from './answer-content';
import { Button } from './ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from './ui/collapsible';
import { Skeleton } from './ui/skeleton';
import { Spinner } from './ui/spinner';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';
import { useToast } from './ui/toast';

export function AnswerThread({
  organizationId,
}: Readonly<{ organizationId: string }>) {
  const t = useT();
  const client = useQueryClient();
  const { toast } = useToast();
  const reportError = useReportError();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [scope, setScope] = useState<'me' | 'organization'>('me');

  const history = useInfiniteQuery({
    queryKey: queryKeys.organizations.answers.list(
      organizationId,
      undefined,
      scope,
    ),
    queryFn: ({ pageParam }) =>
      answersApi.list(organizationId, { cursor: pageParam, askedBy: scope }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  useQueryErrorToast(history.error, () => void history.refetch());

  const remove = useMutation({
    mutationFn: (answerId: string) =>
      answersApi.remove(organizationId, answerId),
    onSuccess: () => {
      toast({
        variant: 'success',
        title: t('answerThread.removedFromHistory'),
      });

      return client.invalidateQueries({
        queryKey: queryKeys.organizations.answers.list(organizationId),
      });
    },
    onError: (error) => reportError(error),
  });

  async function handleDelete(answerId: string) {
    try {
      await remove.mutateAsync(answerId);
      setConfirmingId(null);
    } catch {
      return;
    }
  }

  const rows = history.data?.pages.flatMap((page) => page.answers) ?? [];

  return (
    <section className="space-y-4">
      <HistoryScopeBar scope={scope} onScopeChange={setScope} />

      {history.isPending ? (
        <Skeleton className="h-24 w-full rounded-xl" />
      ) : null}

      {history.isSuccess && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('answerThread.emptyHint')}
        </p>
      ) : null}

      {rows.length > 0 ? (
        <ul className="divide-y">
          {rows.map((answer) => (
            <HistoryRow
              key={answer.id}
              organizationId={organizationId}
              answer={answer}
              expanded={expandedId === answer.id}
              onToggle={() =>
                setExpandedId(expandedId === answer.id ? null : answer.id)
              }
              canDelete={scope === 'me'}
              confirmingDelete={confirmingId === answer.id}
              deleting={remove.isPending}
              onRequestDelete={() => setConfirmingId(answer.id)}
              onCancelDelete={() => setConfirmingId(null)}
              onConfirmDelete={() => void handleDelete(answer.id)}
            />
          ))}
        </ul>
      ) : null}

      {history.hasNextPage ? (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => history.fetchNextPage()}
            disabled={history.isFetchingNextPage}
          >
            {history.isFetchingNextPage ? <Spinner /> : null}
            {t('orgSettings.loadMore')}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function HistoryScopeBar({
  scope,
  onScopeChange,
}: Readonly<{
  scope: 'me' | 'organization';
  onScopeChange: (scope: 'me' | 'organization') => void;
}>) {
  const t = useT();

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      aria-label={t('answerThread.historyScope')}
      value={scope}
      onValueChange={(value) => {
        if (value === 'me' || value === 'organization') {
          onScopeChange(value);
        }
      }}
    >
      <ToggleGroupItem value="me">
        {t('answerThread.yourQuestions')}
      </ToggleGroupItem>
      <ToggleGroupItem value="organization">
        {t('answerThread.everyone')}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

function HistoryRow({
  organizationId,
  answer,
  expanded,
  onToggle,
  canDelete,
  confirmingDelete,
  deleting,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: Readonly<{
  organizationId: string;
  answer: AnswerSummary;
  expanded: boolean;
  onToggle: () => void;
  canDelete: boolean;
  confirmingDelete: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}>) {
  const t = useT();
  const locale = useLocale();

  return (
    <Collapsible asChild open={expanded} onOpenChange={() => onToggle()}>
      <li>
        <div className="flex items-center gap-2 py-4">
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className="h-auto sm:h-auto min-w-0 flex-1 justify-start gap-3 p-0 text-left font-normal whitespace-normal hover:bg-transparent"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {answer.question}
                </span>
                <span className="mt-0.5 flex gap-3 text-xs text-muted-foreground">
                  <span>{formatDateTime(answer.createdAt, locale)}</span>
                  {answer.status === 'partial' ? (
                    <span>{t('answerThread.partialAnswer')}</span>
                  ) : null}
                  {answer.status === 'insufficient_evidence' ? (
                    <span>{t('answerThread.notAnswered')}</span>
                  ) : null}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  'size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-[var(--ease-out)]',
                  expanded && 'rotate-180',
                )}
              />
            </Button>
          </CollapsibleTrigger>
          {canDelete ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={onRequestDelete}
              aria-label={t('answerThread.removeAria', {
                question: answer.question,
              })}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </Button>
          ) : null}
        </div>

        {confirmingDelete ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-end gap-2 pb-4 text-sm"
          >
            <p className="mr-auto">{t('answerThread.confirmRemove')}</p>
            <Button
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={onCancelDelete}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={onConfirmDelete}
            >
              {deleting ? t('answerThread.removing') : t('answerThread.remove')}
            </Button>
          </div>
        ) : null}

        <CollapsibleContent>
          <ExpandedAnswer
            organizationId={organizationId}
            answerId={answer.id}
          />
        </CollapsibleContent>
      </li>
    </Collapsible>
  );
}

function ExpandedAnswer({
  organizationId,
  answerId,
}: Readonly<{ organizationId: string; answerId: string }>) {
  const detail = useQuery({
    queryKey: queryKeys.organizations.answers.detail(organizationId, answerId),
    queryFn: () => answersApi.detail(organizationId, answerId),
  });
  useQueryErrorToast(detail.error, () => void detail.refetch());

  if (detail.isPending) {
    return (
      <div className="pb-5">
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (detail.isError) {
    return null;
  }

  const answer = detail.data.answer;

  return (
    <div className="pb-5">
      {answer.status !== 'insufficient_evidence' ? (
        <AnswerBody
          text={answer.answer ?? ''}
          citations={answer.citations}
          sourceIdPrefix={`answer-${answer.id}`}
        />
      ) : (
        <InsufficientEvidence />
      )}

      {answer.status === 'partial' ? (
        <PartialAnswerNotice missing={answer.missing ?? []} />
      ) : null}

      {answer.citations.length > 0 ? (
        <div className="mt-4">
          <SourcesList
            citations={answer.citations}
            organizationId={organizationId}
            sourceIdPrefix={`answer-${answer.id}`}
          />
        </div>
      ) : null}

      <div className="mt-3 flex justify-end gap-1">
        <AnswerFeedback
          organizationId={organizationId}
          answerId={answer.id}
          initial={answer.feedback}
        />
        <AnswerActions
          organizationId={organizationId}
          answerId={answer.id}
          question={answer.question}
          answer={answer.answer}
          status={answer.status}
          citations={answer.citations}
          missing={answer.missing ?? []}
        />
      </div>
    </div>
  );
}
