import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, MessageSquareText } from 'lucide-react';
import { AnswerActions, AnswerFeedback } from '~/components/answer-actions';
import {
  AnswerBody,
  InsufficientEvidence,
  PartialAnswerNotice,
  SourcesList,
} from '~/components/answer-content';
import { RouteError } from '~/components/route-states';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import { useQueryErrorToast } from '~/hooks/use-error-toast';
import { answersApi } from '~/lib/api/answers';
import { queryKeys } from '~/lib/api/query-keys';
import { formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';

const SUGGESTED_QUESTIONS = [
  'ask.suggestions.summarize',
  'ask.suggestions.policies',
  'ask.suggestions.deadlines',
] as const;

export function AskEmptyConversation({
  organizationId,
  documentsCount,
  documentsPending,
  onSuggestion,
}: Readonly<{
  organizationId: string;
  documentsCount: number;
  documentsPending: boolean;
  onSuggestion: (suggestion: string) => void;
}>) {
  const t = useT();
  const locale = useLocale();
  const starters = useQuery({
    queryKey: queryKeys.organizations.questionSuggestions(
      organizationId,
      locale,
    ),
    queryFn: () => answersApi.starters(organizationId, locale),
    enabled: documentsCount > 0,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const generated = starters.data?.questions ?? [];
  const suggestions =
    generated.length > 0
      ? generated
      : SUGGESTED_QUESTIONS.map((suggestionKey) => t(suggestionKey));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-8 sm:px-6">
        <div className="my-auto max-w-xl">
          <div className="flex size-10 items-center justify-center rounded-xl border border-brand/20 bg-brand/10">
            <MessageSquareText className="size-5 text-brand" />
          </div>
          <h2 className="mt-4 text-lg font-semibold tracking-tight sm:text-xl">
            {t('ask.emptyTitle')}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {documentsCount > 0
              ? t('ask.emptySearch', { count: documentsCount })
              : t('ask.emptyUpload')}
          </p>

          {documentsPending || (documentsCount > 0 && starters.isPending) ? (
            <div className="mt-6 space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <div className="grid grid-cols-1 gap-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-11 w-full rounded-lg" />
                ))}
              </div>
            </div>
          ) : documentsCount > 0 ? (
            <div className="mt-6 space-y-2">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {generated.length > 0
                  ? t('ask.basedOnDocuments')
                  : t('ask.tryAsking')}
              </p>
              <div className="grid grid-cols-1 gap-2">
                {suggestions.map((suggestion) => (
                  <Button
                    key={suggestion}
                    type="button"
                    variant="outline"
                    onClick={() => onSuggestion(suggestion)}
                    className="group h-auto sm:h-auto justify-between gap-3 rounded-lg px-3.5 py-3 text-left text-sm font-normal whitespace-normal"
                  >
                    <span className="min-w-0 wrap-anywhere">{suggestion}</span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <Button asChild variant="outline" className="mt-5">
              <Link
                to="/organizations/$organizationId/documents"
                params={{ organizationId }}
              >
                {t('ask.uploadFirst')}
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AskPermalinkAnswer({
  organizationId,
  answerId,
}: Readonly<{ organizationId: string; answerId: string }>) {
  const t = useT();
  const locale = useLocale();
  const detail = useQuery({
    queryKey: queryKeys.organizations.answers.detail(organizationId, answerId),
    queryFn: () => answersApi.detail(organizationId, answerId),
  });
  useQueryErrorToast(detail.error, () => void detail.refetch());

  return (
    <Card className="border-primary/30">
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {t('ask.sharedAnswer')}
          </p>
          <Button variant="ghost" size="sm" asChild>
            <Link
              to="/organizations/$organizationId/ask"
              params={{ organizationId }}
            >
              {t('documents.close')}
            </Link>
          </Button>
        </div>

        {detail.isPending ? <Skeleton className="h-24 w-full" /> : null}
        {detail.isError ? (
          <RouteError
            title={t('ask.answerLoadError')}
            onRetry={() => void detail.refetch()}
          />
        ) : null}
        {detail.data ? (
          <>
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {detail.data.answer.question}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDateTime(detail.data.answer.createdAt, locale)}
              </p>
            </div>
            {detail.data.answer.status !== 'insufficient_evidence' ? (
              <AnswerBody
                text={detail.data.answer.answer ?? ''}
                citations={detail.data.answer.citations}
                sourceIdPrefix={`shared-${answerId}`}
              />
            ) : (
              <InsufficientEvidence />
            )}
            {detail.data.answer.status === 'partial' ? (
              <PartialAnswerNotice missing={detail.data.answer.missing ?? []} />
            ) : null}
            {detail.data.answer.citations.length > 0 ? (
              <SourcesList
                citations={detail.data.answer.citations}
                organizationId={organizationId}
                sourceIdPrefix={`shared-${answerId}`}
              />
            ) : null}
            <div className="flex justify-end gap-1">
              <AnswerFeedback
                organizationId={organizationId}
                answerId={detail.data.answer.id}
                initial={detail.data.answer.feedback}
              />
              <AnswerActions
                organizationId={organizationId}
                answerId={detail.data.answer.id}
                question={detail.data.answer.question}
                answer={detail.data.answer.answer}
                status={detail.data.answer.status}
                citations={detail.data.answer.citations}
                missing={detail.data.answer.missing ?? []}
              />
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
