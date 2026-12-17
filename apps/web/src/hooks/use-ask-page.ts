import type {
  AnswerListResponse,
  AnswerSummary,
  ConversationSummary,
} from '@knowledgehub/shared-types';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import type { AskedQuestion } from '~/components/ask-messages';
import { useToast } from '~/components/ui/toast';
import { useAnswerStream } from '~/hooks/use-answer-stream';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import { useReadyDocuments } from '~/hooks/use-ready-documents';
import { answersApi } from '~/lib/api/answers';
import { collectionsApi } from '~/lib/api/collections';
import { conversationsApi } from '~/lib/api/conversations';
import { queryKeys } from '~/lib/api/query-keys';
import { clearAskDraft, readAskDraft, writeAskDraft } from '~/lib/ask-draft';
import {
  resolveDocumentScope,
  selectedCollectionId,
} from '~/lib/document-scope';
import { useT } from '~/lib/i18n/hooks';
import { questionSchema } from '~/lib/validation';

export function focusAskComposer() {
  window.requestAnimationFrame(() => {
    document.getElementById('ask-question')?.focus();
  });
}

export function useAskQueries(
  organizationId: string,
  selection: string,
  activeConversationId: string | null,
  conversationScope: 'all' | 'mine' | 'shared',
) {
  const t = useT();
  const ready = useReadyDocuments(organizationId);
  const collections = useQuery({
    queryKey: queryKeys.organizations.collections(organizationId),
    queryFn: () => collectionsApi.list(organizationId),
  });
  const conversations = useInfiniteQuery({
    queryKey: queryKeys.organizations.conversations.list(
      organizationId,
      conversationScope,
    ),
    queryFn: ({ pageParam }) =>
      conversationsApi.list(organizationId, {
        cursor: pageParam,
        limit: 25,
        scope: conversationScope,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  const activeConversationDetail = useQuery({
    queryKey: queryKeys.organizations.conversations.detail(
      organizationId,
      activeConversationId ?? '',
    ),
    queryFn: () =>
      conversationsApi.detail(organizationId, activeConversationId ?? ''),
    enabled: activeConversationId !== null,
    staleTime: 30_000,
  });

  useQueryErrorToast(collections.error, () => void collections.refetch());
  useQueryErrorToast(ready.query.error, () => void ready.query.refetch());
  useQueryErrorToast(conversations.error, () => void conversations.refetch());
  useQueryErrorToast(
    activeConversationDetail.error,
    () => void activeConversationDetail.refetch(),
  );

  const collectionId = selectedCollectionId(selection);
  const selectedCollection = (collections.data ?? []).find(
    (item) => item.id === collectionId,
  );
  const scope = selectedCollection
    ? { documentId: undefined, label: `“${selectedCollection.name}”` }
    : collectionId
      ? { documentId: undefined, label: t('ask.scopeCollection') }
      : resolveDocumentScope(
          selection,
          ready.documents,
          t('ask.scopeAllDocuments'),
        );

  const conversationRows = useMemo(
    () => conversations.data?.pages.flatMap((page) => page.conversations) ?? [],
    [conversations.data],
  );
  const activeConversation = useMemo(
    () =>
      conversationRows.find(
        (conversation) => conversation.id === activeConversationId,
      ),
    [conversationRows, activeConversationId],
  );
  const conversationTitle =
    activeConversation?.title?.trim() ||
    activeConversationDetail.data?.conversation.title?.trim() ||
    t('ask.newConversation');

  return {
    ready,
    collections,
    conversations,
    activeConversationDetail,
    collectionId,
    scope,
    conversationRows,
    conversationTitle,
  };
}

interface UseAskActionsOptions {
  organizationId: string;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  question: string;
  setQuestion: (value: string) => void;
  scope: { documentId: string | undefined; label: string };
  collectionId: string | undefined;
  onConversationSearchChange: (conversationId: string | undefined) => void;
  onCloseConversations: () => void;
}

async function removeAndPruneAnswer(
  client: ReturnType<typeof useQueryClient>,
  organizationId: string,
  conversationId: string,
  answerId: string,
) {
  await answersApi.remove(organizationId, answerId);
  client.setQueryData<InfiniteData<AnswerListResponse>>(
    queryKeys.organizations.answers.list(organizationId, conversationId),
    (data) =>
      data === undefined
        ? data
        : {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              answers: page.answers.filter((row) => row.id !== answerId),
            })),
          },
  );
}

export function useAskActions({
  organizationId,
  activeConversationId,
  setActiveConversationId,
  question,
  setQuestion,
  scope,
  collectionId,
  onConversationSearchChange,
  onCloseConversations,
}: Readonly<UseAskActionsOptions>) {
  const t = useT();
  const client = useQueryClient();
  const { toast } = useToast();
  const reportError = useReportError();
  const stream = useAnswerStream(organizationId);
  const [asked, setAsked] = useState<AskedQuestion | null>(null);
  const [editing, setEditing] = useState<AnswerSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ConversationSummary | null>(
    null,
  );

  useQueryErrorToast(stream.error);

  const createConversation = useMutation({
    mutationFn: () => conversationsApi.create(organizationId),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: queryKeys.organizations.conversations.list(organizationId),
      }),
    onError: (error) => reportError(error),
  });

  const removeConversation = useMutation({
    mutationFn: (conversationId: string) =>
      conversationsApi.remove(organizationId, conversationId),
    onSuccess: (_data, conversationId) => {
      if (activeConversationId === conversationId) {
        handleStartNewConversation();
      }
      toast({ variant: 'success', title: t('ask.conversationDeleted') });
      return client.invalidateQueries({
        queryKey: queryKeys.organizations.conversations.all(organizationId),
      });
    },
    onError: (error) => reportError(error),
  });

  function invalidateConversation(conversationId: string) {
    void client.invalidateQueries({
      queryKey: queryKeys.organizations.answers.list(
        organizationId,
        conversationId,
      ),
    });
    void client.invalidateQueries({
      queryKey: queryKeys.organizations.conversations.list(organizationId),
    });
  }

  async function resolveConversationId() {
    if (activeConversationId !== null) {
      return activeConversationId;
    }
    try {
      const created = await createConversation.mutateAsync();
      const conversationId = created.conversation.id;
      setActiveConversationId(conversationId);
      onConversationSearchChange(conversationId);
      return conversationId;
    } catch {
      return null;
    }
  }

  async function handleSubmit(
    revision?: Readonly<{ question: string; replaceAnswerId?: string }>,
  ) {
    if (stream.status === 'streaming') {
      return;
    }
    const result = questionSchema(t).safeParse({
      question: revision?.question ?? question,
    });
    if (!result.success) {
      reportError(
        new Error(
          result.error.issues[0]?.message ?? t('validation.questionRequired'),
        ),
      );
      return;
    }
    const conversationId = await resolveConversationId();
    if (conversationId === null) {
      return;
    }
    const replaceAnswerId =
      revision === undefined ? editing?.id : revision.replaceAnswerId;
    if (replaceAnswerId !== undefined) {
      try {
        await removeAndPruneAnswer(
          client,
          organizationId,
          conversationId,
          replaceAnswerId,
        );
      } catch (error) {
        reportError(error);
        return;
      }
    }

    setEditing(null);
    setAsked({
      question: result.data.question,
      documentId: scope.documentId,
      scopeLabel: scope.label,
    });
    if (revision === undefined) {
      clearAskDraft(organizationId, activeConversationId ?? undefined);
      clearAskDraft(organizationId, conversationId);
      setQuestion('');
    }
    await stream.ask(
      result.data.question,
      scope.documentId,
      conversationId,
      collectionId ? [collectionId] : undefined,
    );
    invalidateConversation(conversationId);
  }

  function handleStop() {
    stream.cancel();
    if (activeConversationId !== null) {
      invalidateConversation(activeConversationId);
    }
  }

  function handleEditAnswer(answer: AnswerSummary) {
    setEditing(answer);
    setQuestion(answer.question);
    focusAskComposer();
  }

  function handleCancelEdit() {
    setEditing(null);
    setQuestion(
      readAskDraft(organizationId, activeConversationId ?? undefined),
    );
  }

  function handleStartNewConversation() {
    stream.reset();
    setAsked(null);
    setEditing(null);
    setActiveConversationId(null);
    onConversationSearchChange(undefined);
    setQuestion(readAskDraft(organizationId));
    onCloseConversations();
  }

  function handleSelectConversation(conversationId: string) {
    if (conversationId === activeConversationId) {
      onCloseConversations();
      return;
    }
    stream.reset();
    setAsked(null);
    setEditing(null);
    setActiveConversationId(conversationId);
    onConversationSearchChange(conversationId);
    setQuestion(readAskDraft(organizationId, conversationId));
    onCloseConversations();
  }

  function handleQuestionChange(value: string) {
    setQuestion(value);
    if (editing === null) {
      writeAskDraft(organizationId, activeConversationId ?? undefined, value);
    }
  }

  async function handleDelete() {
    if (deleteTarget === null || removeConversation.isPending) {
      return;
    }
    try {
      await removeConversation.mutateAsync(deleteTarget.id);
      clearAskDraft(organizationId, deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      return;
    }
  }

  return {
    stream,
    asked,
    editing,
    deleteTarget,
    setDeleteTarget,
    createConversation,
    removeConversation,
    handleSubmit,
    handleStop,
    handleEditAnswer,
    handleCancelEdit,
    handleStartNewConversation,
    handleSelectConversation,
    handleQuestionChange,
    handleDelete,
  };
}
