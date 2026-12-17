import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { AskComposer } from '~/components/ask-composer';
import { ConversationMessages } from '~/components/ask-messages';
import { AskPageDialogs } from '~/components/ask-page-dialogs';
import {
  AskEmptyConversation,
  AskPermalinkAnswer,
} from '~/components/ask-page-empty';
import { AskPageHeader } from '~/components/ask-page-header';
import { AskReadOnlyFooter } from '~/components/ask-page-readonly-footer';
import { ConversationRail } from '~/components/conversation-rail';
import { RouteError } from '~/components/route-states';
import { useToast } from '~/components/ui/toast';
import {
  focusAskComposer,
  useAskActions,
  useAskQueries,
} from '~/hooks/use-ask-page';
import { useConversationPrint } from '~/hooks/use-conversation-print';
import { conversationsApi } from '~/lib/api/conversations';
import { readAskDraft, writeAskDraft } from '~/lib/ask-draft';
import {
  ALL_DOCUMENTS,
  collectionSelection,
  selectedCollectionId,
} from '~/lib/document-scope';
import { useT } from '~/lib/i18n/hooks';
import { createTranslator } from '~/lib/i18n/translate';
import { pageHead } from '~/lib/seo';

export const Route = createFileRoute(
  '/_authenticated/organizations/$organizationId/ask',
)({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    answer?: string;
    q?: string;
    documentId?: string;
    collectionId?: string;
    conversation?: string;
  } => ({
    answer:
      typeof search.answer === 'string' && search.answer.trim().length > 0
        ? search.answer
        : undefined,
    q:
      typeof search.q === 'string' && search.q.trim().length > 0
        ? search.q
        : undefined,
    documentId:
      typeof search.documentId === 'string' &&
      search.documentId.trim().length > 0
        ? search.documentId
        : undefined,
    collectionId:
      typeof search.collectionId === 'string' ? search.collectionId : undefined,
    conversation:
      typeof search.conversation === 'string' &&
      search.conversation.trim().length > 0
        ? search.conversation
        : undefined,
  }),
  head: ({ match }) => {
    const t = createTranslator(match.context.locale);
    return pageHead({
      title: t('ask.pageTitle'),
      description: t('ask.pageDescription'),
    });
  },
  component: AskPage,
});

function AskPage() {
  const t = useT();
  const { organizationId } = Route.useParams();
  const search = Route.useSearch();
  const {
    answer: permalinkAnswerId,
    q: presetQuestion,
    documentId: presetDocumentId,
    collectionId: presetCollectionId,
    conversation: presetConversationId,
  } = search;
  const navigate = useNavigate();
  const { toast } = useToast();
  const [question, setQuestion] = useState(
    () => presetQuestion ?? readAskDraft(organizationId, presetConversationId),
  );
  const [selection, setSelection] = useState(
    presetCollectionId
      ? collectionSelection(presetCollectionId)
      : (presetDocumentId ?? ALL_DOCUMENTS),
  );
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(presetConversationId ?? null);
  const [showConversations, setShowConversations] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [conversationScope, setConversationScope] = useState<
    'all' | 'mine' | 'shared'
  >('all');

  useEffect(() => {
    setActiveConversationId(presetConversationId ?? null);
    setQuestion(
      presetQuestion ?? readAskDraft(organizationId, presetConversationId),
    );
  }, [organizationId, presetConversationId, presetQuestion]);

  useEffect(() => {
    setSelection(
      presetCollectionId
        ? collectionSelection(presetCollectionId)
        : (presetDocumentId ?? ALL_DOCUMENTS),
    );
  }, [organizationId, presetCollectionId, presetDocumentId]);

  function handleConversationSearchChange(conversationId: string | undefined) {
    void navigate({
      to: '/organizations/$organizationId/ask',
      params: { organizationId },
      search: {
        ...search,
        conversation: conversationId,
        answer: undefined,
      },
      replace: true,
    });
  }

  function handleDocumentChange(value: string) {
    setSelection(value);
    void navigate({
      to: '/organizations/$organizationId/ask',
      params: { organizationId },
      search: {
        ...search,
        documentId:
          value !== ALL_DOCUMENTS && !selectedCollectionId(value)
            ? value
            : undefined,
        collectionId: selectedCollectionId(value),
      },
      replace: true,
    });
  }

  const queries = useAskQueries(
    organizationId,
    selection,
    activeConversationId,
    conversationScope,
  );
  const actions = useAskActions({
    organizationId,
    activeConversationId,
    setActiveConversationId,
    question,
    setQuestion,
    scope: queries.scope,
    collectionId: queries.collectionId,
    onConversationSearchChange: handleConversationSearchChange,
    onCloseConversations: () => setShowConversations(false),
  });
  const conversationPrint = useConversationPrint(organizationId);

  function handleExportError() {
    toast({ variant: 'error', title: t('ask.exportError') });
  }

  const streaming = actions.stream.status === 'streaming';
  const heading =
    activeConversationId === null ? t('ask.title') : queries.conversationTitle;
  const subtitle =
    activeConversationId === null
      ? t('ask.subtitleNew')
      : t('ask.subtitleFollowUp');
  const activeConversation =
    queries.activeConversationDetail.data?.conversation;

  return (
    <div className="space-y-6">
      {queries.collections.isError ? (
        <RouteError
          title={t('documents.collectionsLoadError')}
          onRetry={() => void queries.collections.refetch()}
        />
      ) : null}
      {queries.ready.query.isError ? (
        <RouteError
          title={t('documents.loadError')}
          onRetry={() => void queries.ready.query.refetch()}
        />
      ) : null}
      {queries.activeConversationDetail.isError ? (
        <RouteError
          title={t('ask.conversationLoadError')}
          onRetry={() => void queries.activeConversationDetail.refetch()}
        />
      ) : null}
      {permalinkAnswerId !== undefined ? (
        <AskPermalinkAnswer
          organizationId={organizationId}
          answerId={permalinkAnswerId}
        />
      ) : null}

      <div className="-mx-4 -mt-6 -mb-6 grid h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] grid-cols-1 overflow-hidden border-b bg-card sm:-mx-6 sm:-mt-8 sm:-mb-8 md:m-0 md:h-[calc(100dvh-14.5rem)] md:rounded-xl md:border md:shadow-sm lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="hidden min-h-0 min-w-0 border-r bg-muted/20 lg:block">
          <ConversationRail
            conversations={queries.conversationRows}
            scope={conversationScope}
            onScopeChange={setConversationScope}
            activeConversationId={activeConversationId}
            listId="conversation-list"
            isPending={queries.conversations.isPending}
            isError={queries.conversations.isError}
            onRetry={() => void queries.conversations.refetch()}
            hasNextPage={queries.conversations.hasNextPage}
            isFetchingNextPage={queries.conversations.isFetchingNextPage}
            onFetchNextPage={() => void queries.conversations.fetchNextPage()}
            onNew={actions.handleStartNewConversation}
            onSelect={actions.handleSelectConversation}
            onDelete={(conversation) => {
              actions.removeConversation.reset();
              actions.setDeleteTarget(conversation);
            }}
            onOpenHistory={() => setShowHistory(true)}
          />
        </aside>

        <div className="flex min-h-0 min-w-0 flex-col">
          <AskPageHeader
            organizationId={organizationId}
            heading={heading}
            subtitle={subtitle}
            activeConversationId={activeConversationId}
            activeConversation={activeConversation}
            preparingPrint={conversationPrint.preparing}
            onOpenConversations={() => setShowConversations(true)}
            onExportMarkdown={() => {
              if (activeConversationId === null) return;
              void conversationsApi
                .export(organizationId, activeConversationId)
                .catch(handleExportError);
            }}
            onExportPdf={() => {
              if (activeConversationId === null) return;
              void conversationPrint
                .print(activeConversationId, queries.conversationTitle)
                .catch(handleExportError);
            }}
            onNewConversation={actions.handleStartNewConversation}
          />

          {activeConversationId === null ? (
            <AskEmptyConversation
              organizationId={organizationId}
              documentsCount={queries.ready.documents.length}
              documentsPending={queries.ready.query.isPending}
              onSuggestion={(suggestion) => {
                actions.handleQuestionChange(suggestion);
                focusAskComposer();
              }}
            />
          ) : (
            <ConversationMessages
              organizationId={organizationId}
              conversationId={activeConversationId}
              pending={actions.asked}
              stream={{
                status: actions.stream.status,
                answerStatus: actions.stream.answerStatus,
                text: actions.stream.text,
                missing: actions.stream.missing,
                citations: actions.stream.citations,
              }}
              lastTurnActions={
                activeConversation?.canEdit === true
                  ? {
                      disabled:
                        streaming || actions.createConversation.isPending,
                      onRegenerate: (answer) =>
                        void actions.handleSubmit({
                          question: answer.question,
                          replaceAnswerId: answer.id,
                        }),
                      onEdit: actions.handleEditAnswer,
                      onFollowUp: (followUp) =>
                        void actions.handleSubmit({ question: followUp }),
                    }
                  : undefined
              }
            />
          )}

          {activeConversation?.canEdit === false ? (
            <AskReadOnlyFooter
              creatorName={activeConversation.createdBy?.firstName}
              onFollowUpNew={() => {
                writeAskDraft(organizationId, undefined, question);
                actions.handleStartNewConversation();
                focusAskComposer();
              }}
            />
          ) : (
            <AskComposer
              draftScope={JSON.stringify([
                organizationId,
                activeConversationId,
                presetQuestion,
              ])}
              organizationId={organizationId}
              documents={queries.ready.documents}
              selection={selection}
              collections={queries.collections.data ?? []}
              question={question}
              onQuestionChange={actions.handleQuestionChange}
              onDocumentChange={handleDocumentChange}
              onSubmit={() => void actions.handleSubmit()}
              onStop={actions.handleStop}
              editing={actions.editing !== null}
              onCancelEdit={actions.handleCancelEdit}
              streaming={streaming}
              submitting={actions.createConversation.isPending}
              documentsPending={queries.ready.query.isPending}
            />
          )}
        </div>
      </div>

      {conversationPrint.portal}

      <AskPageDialogs
        organizationId={organizationId}
        conversations={queries.conversationRows}
        conversationScope={conversationScope}
        onScopeChange={setConversationScope}
        activeConversationId={activeConversationId}
        conversationsPending={queries.conversations.isPending}
        conversationsError={queries.conversations.isError}
        onRetryConversations={() => void queries.conversations.refetch()}
        hasNextPage={queries.conversations.hasNextPage}
        isFetchingNextPage={queries.conversations.isFetchingNextPage}
        onFetchNextPage={() => void queries.conversations.fetchNextPage()}
        onNewConversation={actions.handleStartNewConversation}
        onSelectConversation={actions.handleSelectConversation}
        onRequestDelete={(conversation) => {
          actions.removeConversation.reset();
          actions.setDeleteTarget(conversation);
        }}
        showConversations={showConversations}
        onShowConversationsChange={setShowConversations}
        showHistory={showHistory}
        onShowHistoryChange={setShowHistory}
        deleteTarget={actions.deleteTarget}
        onCloseDelete={() => actions.setDeleteTarget(null)}
        onConfirmDelete={() => void actions.handleDelete()}
        deleting={actions.removeConversation.isPending}
      />
    </div>
  );
}
