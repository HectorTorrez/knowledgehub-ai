import type {
  AnswerFeedbackSummary,
  AnswerResponse,
  AnswerSummary,
} from '@knowledgehub/shared-types';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  CornerDownRight,
  Pencil,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AnswerActions, AnswerFeedback } from '~/components/answer-actions';
import {
  AnswerBody,
  AnswerSources,
  InsufficientEvidence,
  PartialAnswerNotice,
} from '~/components/answer-content';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Separator } from '~/components/ui/separator';
import { Skeleton } from '~/components/ui/skeleton';
import { Spinner } from '~/components/ui/spinner';
import { useQueryErrorToast } from '~/hooks/use-error-toast';
import { answersApi } from '~/lib/api/answers';
import { queryKeys } from '~/lib/api/query-keys';
import { sourceId } from '~/lib/answer-source';
import { formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';

export interface AskedQuestion {
  question: string;
  documentId: string | undefined;
  scopeLabel: string;
}

export interface LastTurnActions {
  disabled: boolean;
  onFollowUp: (question: string) => void;
  onRegenerate: (answer: AnswerSummary) => void;
  onEdit: (answer: AnswerSummary) => void;
}

export interface StreamSnapshot {
  status: 'idle' | 'streaming' | 'done' | 'error';
  answerStatus: AnswerResponse['status'] | null;
  text: string;
  missing: string[];
  citations: AnswerResponse['citations'];
}

export function ConversationMessages({
  organizationId,
  conversationId,
  pending,
  stream,
  lastTurnActions,
}: Readonly<{
  organizationId: string;
  conversationId: string;
  pending: AskedQuestion | null;
  stream: StreamSnapshot;
  lastTurnActions?: LastTurnActions;
}>) {
  const answers = useInfiniteQuery({
    queryKey: queryKeys.organizations.answers.list(
      organizationId,
      conversationId,
    ),
    queryFn: ({ pageParam }) =>
      answersApi.list(organizationId, {
        conversationId,
        cursor: pageParam,
        limit: 25,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  useQueryErrorToast(answers.error, () => void answers.refetch());

  const rows = useMemo(
    () =>
      (answers.data?.pages.flatMap((page) => page.answers) ?? [])
        .slice()
        .reverse(),
    [answers.data],
  );

  const persisted = useMemo(
    () => new Set(rows.map((row) => row.question)),
    [rows],
  );
  const pendingVisible =
    pending !== null &&
    (!persisted.has(pending.question) ||
      stream.status === 'streaming' ||
      (stream.status === 'error' && stream.text.length > 0));

  return (
    <ConversationMessagesFeed
      key={conversationId}
      organizationId={organizationId}
      rows={rows}
      isPending={answers.isPending}
      hasNextPage={answers.hasNextPage}
      isFetchingNextPage={answers.isFetchingNextPage}
      onFetchNextPage={() => void answers.fetchNextPage()}
      pending={pending}
      pendingVisible={pendingVisible}
      stream={stream}
      lastTurnActions={lastTurnActions}
    />
  );
}

function ConversationMessagesFeed({
  organizationId,
  rows,
  isPending,
  hasNextPage,
  isFetchingNextPage,
  onFetchNextPage,
  pending,
  pendingVisible,
  stream,
  lastTurnActions,
}: Readonly<{
  organizationId: string;
  rows: AnswerSummary[];
  isPending: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onFetchNextPage: () => void;
  pending: AskedQuestion | null;
  pendingVisible: boolean;
  stream: StreamSnapshot;
  lastTurnActions?: LastTurnActions;
}>) {
  const t = useT();
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  const pendingQuestionRef = useRef<string | null>(null);
  const currentPendingQuestion = pending?.question ?? null;
  const [jumpState, setJumpState] = useState<{
    visible: boolean;
    pendingQuestion: string | null;
  }>({ visible: false, pendingQuestion: currentPendingQuestion });

  const showJump =
    jumpState.visible &&
    (currentPendingQuestion === null ||
      jumpState.pendingQuestion === currentPendingQuestion);

  const scrollToEnd = useCallback((behavior: ScrollBehavior) => {
    const element = scrollRef.current;

    if (element === null) {
      return;
    }

    element.scrollTo({ top: element.scrollHeight, behavior });
  }, []);

  const pinToEnd = useCallback(() => {
    const element = scrollRef.current;

    if (element === null) {
      return;
    }

    element.scrollTop = element.scrollHeight;
  }, []);

  useEffect(() => {
    const element = contentRef.current;

    if (element === null) {
      return;
    }

    const observer = new ResizeObserver(() => {
      if (pinnedRef.current) {
        pinToEnd();
      }
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [pinToEnd]);

  function handleScroll() {
    const element = scrollRef.current;

    if (element === null) {
      return;
    }

    const distance =
      element.scrollHeight - element.scrollTop - element.clientHeight;
    const scrolledUp = element.scrollTop < lastScrollTopRef.current - 1;

    lastScrollTopRef.current = element.scrollTop;

    if (distance < 96) {
      pinnedRef.current = true;
    } else if (scrolledUp) {
      pinnedRef.current = false;
    }

    setJumpState({
      visible: !pinnedRef.current && distance > 220,
      pendingQuestion: currentPendingQuestion,
    });
  }

  useEffect(() => {
    if (pending === null) {
      pendingQuestionRef.current = null;
      return;
    }

    if (pendingQuestionRef.current === pending.question) {
      return;
    }

    pendingQuestionRef.current = pending.question;
    pinnedRef.current = true;
    pinToEnd();
  }, [pending, pinToEnd]);

  useEffect(() => {
    if (!pinnedRef.current) {
      return;
    }

    pinToEnd();
  }, [
    rows.length,
    pendingVisible,
    stream.text.length,
    stream.status,
    pinToEnd,
  ]);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto overscroll-contain"
      >
        <div
          ref={contentRef}
          className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-6 sm:px-6"
        >
          <MessageList
            organizationId={organizationId}
            rows={rows}
            isPending={isPending}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onFetchNextPage={onFetchNextPage}
            pending={pending}
            pendingVisible={pendingVisible}
            stream={stream}
            lastTurnActions={lastTurnActions}
          />
        </div>
      </div>

      {showJump ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-background shadow-md"
          onClick={() => {
            pinnedRef.current = true;
            setJumpState({
              visible: false,
              pendingQuestion: currentPendingQuestion,
            });
            scrollToEnd('smooth');
          }}
        >
          <ArrowDown />
          {t('askMessages.jumpToLatest')}
        </Button>
      ) : null}
    </div>
  );
}

function MessageList({
  organizationId,
  rows,
  isPending,
  hasNextPage,
  isFetchingNextPage,
  onFetchNextPage,
  pending,
  pendingVisible,
  stream,
  lastTurnActions,
}: Readonly<{
  organizationId: string;
  rows: AnswerSummary[];
  isPending: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onFetchNextPage: () => void;
  pending: AskedQuestion | null;
  pendingVisible: boolean;
  stream: StreamSnapshot;
  lastTurnActions?: LastTurnActions;
}>) {
  'use memo';

  const t = useT();

  return (
    <>
      {isPending && rows.length === 0 && !pendingVisible ? (
        <div className="space-y-3">
          <Skeleton className="ml-auto h-12 w-2/3 rounded-2xl" />
          <AssistantFrame heading="KnowledgeHub">
            <Skeleton className="h-24 w-full rounded-2xl" />
          </AssistantFrame>
        </div>
      ) : null}

      {hasNextPage ? (
        <div className="mb-6 flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={onFetchNextPage}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? <Spinner /> : null}
            {t('askMessages.loadEarlier')}
          </Button>
        </div>
      ) : null}

      {rows.length === 0 && !pendingVisible && !isPending ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {t('askMessages.noQuestions')}
        </p>
      ) : null}

      <ol className="flex flex-col gap-8">
        {rows.map((answer, index) => (
          <li key={answer.id}>
            <PersistedTurn
              organizationId={organizationId}
              answer={answer}
              actions={
                index === rows.length - 1 && !pendingVisible
                  ? lastTurnActions
                  : undefined
              }
            />
          </li>
        ))}

        {pendingVisible && pending !== null ? (
          <li>
            <PendingTurn pending={pending} stream={stream} />
          </li>
        ) : null}
      </ol>
    </>
  );
}

function PersistedTurn({
  organizationId,
  answer,
  actions,
}: Readonly<{
  organizationId: string;
  answer: AnswerSummary;
  actions?: LastTurnActions;
}>) {
  'use memo';

  const locale = useLocale();
  const detail = useQuery({
    queryKey: queryKeys.organizations.answers.detail(organizationId, answer.id),
    queryFn: () => answersApi.detail(organizationId, answer.id),
    initialData: answer.detail ? { answer: answer.detail } : undefined,
    enabled: !answer.detail,
  });
  useQueryErrorToast(detail.error, () => void detail.refetch());

  return (
    <article className="space-y-3">
      <QuestionBubble question={answer.question} />

      {detail.isPending ? (
        <AssistantFrame
          heading="KnowledgeHub"
          meta={formatDateTime(answer.createdAt, locale)}
        >
          <Skeleton className="h-24 w-full rounded-2xl" />
        </AssistantFrame>
      ) : null}

      {detail.data ? (
        <AssistantAnswer
          organizationId={organizationId}
          answerId={detail.data.answer.id}
          question={detail.data.answer.question}
          answer={detail.data.answer.answer}
          missing={detail.data.answer.missing ?? []}
          status={detail.data.answer.status}
          citations={detail.data.answer.citations}
          createdAt={detail.data.answer.createdAt}
          feedback={detail.data.answer.feedback}
          sourceIdPrefix={`answer-${detail.data.answer.id}`}
          revise={
            actions === undefined ? undefined : (
              <ReviseActions answer={answer} actions={actions} />
            )
          }
        />
      ) : null}

      {actions !== undefined &&
      detail.data !== undefined &&
      detail.data.answer.status !== 'insufficient_evidence' ? (
        <FollowUpSuggestions
          organizationId={organizationId}
          answerId={answer.id}
          disabled={actions.disabled}
          onSelect={actions.onFollowUp}
        />
      ) : null}
    </article>
  );
}

function PendingTurn({
  pending,
  stream,
}: Readonly<{ pending: AskedQuestion; stream: StreamSnapshot }>) {
  const t = useT();
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [pendingSource, setPendingSource] = useState<number | null>(null);
  const hasText = stream.text.length > 0;
  const insufficient = stream.answerStatus === 'insufficient_evidence';

  useEffect(() => {
    if (pendingSource === null || !sourcesOpen) {
      return;
    }

    const element = document.getElementById(
      sourceId('pending-answer', pendingSource),
    );

    if (element !== null) {
      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;

      element.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }

    setPendingSource(null);
  }, [pendingSource, sourcesOpen]);

  return (
    <article className="space-y-3">
      <QuestionBubble question={pending.question} />

      <AssistantFrame
        heading="KnowledgeHub"
        meta={t('askMessages.answeredFrom', { scope: pending.scopeLabel })}
      >
        <Card className="rounded-2xl shadow-none">
          <CardContent
            role="status"
            aria-live="polite"
            className="space-y-3 p-4 sm:p-5"
          >
            {insufficient ? (
              <InsufficientEvidence />
            ) : hasText ? (
              <AnswerBody
                text={stream.text}
                citations={stream.citations}
                sourceIdPrefix="pending-answer"
                onCitationSelect={(marker) => {
                  setSourcesOpen(true);
                  setPendingSource(marker);
                }}
              />
            ) : stream.status === 'streaming' ? (
              <ThinkingIndicator scopeLabel={pending.scopeLabel} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t('askMessages.noAnswer')}
              </p>
            )}

            {stream.answerStatus === 'partial' ? (
              <PartialAnswerNotice missing={stream.missing} />
            ) : null}

            {stream.status === 'streaming' && hasText ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Spinner className="size-3.5" />
                {t('askMessages.writing')}
              </p>
            ) : null}
          </CardContent>
        </Card>

        {stream.citations.length > 0 ? (
          <AnswerSources
            citations={stream.citations}
            sourceIdPrefix="pending-answer"
            open={sourcesOpen}
            onOpenChange={setSourcesOpen}
          />
        ) : null}
      </AssistantFrame>
    </article>
  );
}

function AssistantAnswer({
  organizationId,
  answerId,
  question,
  answer,
  status,
  citations,
  missing,
  createdAt,
  feedback,
  sourceIdPrefix,
  revise,
}: Readonly<{
  revise?: ReactNode;
  organizationId: string;
  answerId: string;
  question: string;
  answer: string | null;
  status: AnswerResponse['status'];
  missing: string[];
  citations: AnswerResponse['citations'];
  createdAt: string;
  feedback: AnswerFeedbackSummary | null;
  sourceIdPrefix: string;
}>) {
  'use memo';

  const t = useT();
  const locale = useLocale();
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [pendingSource, setPendingSource] = useState<number | null>(null);

  useEffect(() => {
    if (pendingSource === null || !sourcesOpen) {
      return;
    }

    const element = document.getElementById(
      sourceId(sourceIdPrefix, pendingSource),
    );

    if (element !== null) {
      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;

      element.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }

    setPendingSource(null);
  }, [pendingSource, sourcesOpen, sourceIdPrefix]);

  return (
    <AssistantFrame
      heading="KnowledgeHub"
      meta={formatDateTime(createdAt, locale)}
    >
      <Card className="rounded-2xl shadow-none">
        <CardContent className="space-y-3 p-4 sm:p-5">
          {status !== 'insufficient_evidence' ? (
            <AnswerBody
              text={answer ?? ''}
              citations={citations}
              sourceIdPrefix={sourceIdPrefix}
              onCitationSelect={(marker) => {
                setSourcesOpen(true);
                setPendingSource(marker);
              }}
            />
          ) : (
            <InsufficientEvidence />
          )}
          {status === 'partial' ? (
            <PartialAnswerNotice missing={missing} />
          ) : null}
        </CardContent>
      </Card>

      {citations.length > 0 ? (
        <AnswerSources
          citations={citations}
          organizationId={organizationId}
          sourceIdPrefix={sourceIdPrefix}
          open={sourcesOpen}
          onOpenChange={setSourcesOpen}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-1">
        <span className="mr-1 hidden text-[11px] text-muted-foreground sm:inline">
          {t('askMessages.wasHelpful')}
        </span>
        <AnswerFeedback
          organizationId={organizationId}
          answerId={answerId}
          initial={feedback}
        />
        <Separator orientation="vertical" className="mx-1 h-4" />
        <AnswerActions
          organizationId={organizationId}
          answerId={answerId}
          question={question}
          answer={answer}
          status={status}
          citations={citations}
          missing={missing}
        />
        {revise === undefined ? null : (
          <>
            <Separator orientation="vertical" className="mx-1 h-4" />
            {revise}
          </>
        )}
      </div>
    </AssistantFrame>
  );
}

function FollowUpSuggestions({
  organizationId,
  answerId,
  disabled,
  onSelect,
}: Readonly<{
  organizationId: string;
  answerId: string;
  disabled: boolean;
  onSelect: (question: string) => void;
}>) {
  const t = useT();
  const followUps = useQuery({
    queryKey: queryKeys.organizations.answers.followUps(
      organizationId,
      answerId,
    ),
    queryFn: () => answersApi.followUps(organizationId, answerId),
    staleTime: Infinity,
    retry: false,
  });

  if (followUps.isPending) {
    return (
      <div className="flex flex-wrap gap-2 pl-9 sm:pl-10" aria-hidden="true">
        <Skeleton className="h-8 w-48 rounded-full" />
        <Skeleton className="h-8 w-40 rounded-full" />
      </div>
    );
  }

  const questions = followUps.data?.questions ?? [];

  if (questions.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label={t('askMessages.followUps')}
      className="flex flex-wrap gap-2 pl-9 sm:pl-10"
    >
      {questions.map((question) => (
        <Button
          key={question}
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          aria-label={t('askMessages.askFollowUp', { question })}
          className="h-auto min-h-8 max-w-full justify-start rounded-full px-3 py-1.5 text-left text-xs font-normal whitespace-normal sm:h-auto"
          onClick={() => onSelect(question)}
        >
          <CornerDownRight className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 wrap-anywhere">{question}</span>
        </Button>
      ))}
    </nav>
  );
}

function ReviseActions({
  answer,
  actions,
}: Readonly<{ answer: AnswerSummary; actions: LastTurnActions }>) {
  const t = useT();

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={actions.disabled}
        aria-label={t('askMessages.regenerateFor', {
          question: answer.question,
        })}
        title={t('askMessages.regenerate')}
        onClick={() => actions.onRegenerate(answer)}
      >
        <RefreshCw className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={actions.disabled}
        aria-label={t('askMessages.editFor', { question: answer.question })}
        title={t('askMessages.edit')}
        onClick={() => actions.onEdit(answer)}
      >
        <Pencil className="size-4" />
      </Button>
    </>
  );
}

function AssistantFrame({
  heading,
  meta,
  children,
}: Readonly<{
  heading: string;
  meta?: string;
  children: ReactNode;
}>) {
  return (
    <div className="flex gap-2.5 sm:gap-3">
      <span
        aria-hidden="true"
        className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted/40"
      >
        <Sparkles className="size-3.5 text-muted-foreground" />
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
          <span className="font-medium text-foreground">{heading}</span>
          {meta !== undefined ? <span>{meta}</span> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

function QuestionBubble({ question }: Readonly<{ question: string }>) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-muted px-4 py-2.5">
        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
          {question}
        </p>
      </div>
    </div>
  );
}

function ThinkingIndicator({ scopeLabel }: Readonly<{ scopeLabel: string }>) {
  const t = useT();

  return (
    <div className="flex items-center gap-2.5 py-0.5 text-sm text-muted-foreground">
      <span aria-hidden="true" className="flex items-center gap-1">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className="size-1.5 animate-pulse rounded-full bg-muted-foreground/70 motion-reduce:animate-none"
            style={{ animationDelay: `${index * 200}ms` }}
          />
        ))}
      </span>
      {t('askMessages.searchingScope', { scope: scopeLabel })}
    </div>
  );
}
