import type { ConversationSummary } from '@knowledgehub/shared-types';
import { AnswerThread } from '~/components/answer-thread';
import { ConversationRail } from '~/components/conversation-rail';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { buttonVariants } from '~/components/ui/button-variants';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '~/components/ui/sheet';
import { useT } from '~/lib/i18n/hooks';

export interface AskPageDialogsProps {
  organizationId: string;
  conversations: ConversationSummary[];
  conversationScope: 'all' | 'mine' | 'shared';
  onScopeChange: (scope: 'all' | 'mine' | 'shared') => void;
  activeConversationId: string | null;
  conversationsPending: boolean;
  conversationsError: boolean;
  onRetryConversations: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onFetchNextPage: () => void;
  onNewConversation: () => void;
  onSelectConversation: (conversationId: string) => void;
  onRequestDelete: (conversation: ConversationSummary) => void;
  showConversations: boolean;
  onShowConversationsChange: (open: boolean) => void;
  showHistory: boolean;
  onShowHistoryChange: (open: boolean) => void;
  deleteTarget: ConversationSummary | null;
  onCloseDelete: () => void;
  onConfirmDelete: () => void;
  deleting: boolean;
}

export function AskPageDialogs({
  organizationId,
  conversations,
  conversationScope,
  onScopeChange,
  activeConversationId,
  conversationsPending,
  conversationsError,
  onRetryConversations,
  hasNextPage,
  isFetchingNextPage,
  onFetchNextPage,
  onNewConversation,
  onSelectConversation,
  onRequestDelete,
  showConversations,
  onShowConversationsChange,
  showHistory,
  onShowHistoryChange,
  deleteTarget,
  onCloseDelete,
  onConfirmDelete,
  deleting,
}: Readonly<AskPageDialogsProps>) {
  const t = useT();

  return (
    <>
      <Sheet open={showConversations} onOpenChange={onShowConversationsChange}>
        <SheetContent
          side="left"
          className="w-[85vw] gap-0 p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:max-w-sm"
        >
          <SheetHeader className="shrink-0 border-b px-4 py-3 pr-12">
            <SheetTitle className="text-base">
              {t('ask.conversations')}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t('ask.switchConversation')}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1">
            <ConversationRail
              conversations={conversations}
              scope={conversationScope}
              onScopeChange={onScopeChange}
              activeConversationId={activeConversationId}
              listId="conversation-list-mobile"
              showHeading={false}
              isPending={conversationsPending}
              isError={conversationsError}
              onRetry={onRetryConversations}
              hasNextPage={hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
              onFetchNextPage={onFetchNextPage}
              onNew={onNewConversation}
              onSelect={onSelectConversation}
              onDelete={onRequestDelete}
              onOpenHistory={() => {
                onShowConversationsChange(false);
                onShowHistoryChange(true);
              }}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={showHistory} onOpenChange={onShowHistoryChange}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12 sm:px-6">
            <DialogTitle className="text-base">{t('ask.history')}</DialogTitle>
            <DialogDescription className="sr-only">
              {t('ask.historyDescription')}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            <AnswerThread organizationId={organizationId} />
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            onCloseDelete();
          }
        }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{t('ask.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('ask.deleteDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: 'destructive' })}
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                onConfirmDelete();
              }}
            >
              {deleting ? t('documents.deleting') : t('documents.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
