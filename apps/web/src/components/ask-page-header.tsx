import type { ComponentProps } from 'react';
import {
  Download,
  FileText,
  PanelLeft,
  Printer,
  SquarePen,
} from 'lucide-react';
import { ConversationShare } from '~/components/conversation-share';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Spinner } from '~/components/ui/spinner';
import { useT } from '~/lib/i18n/hooks';

type ShareConversation = ComponentProps<
  typeof ConversationShare
>['conversation'];

export interface AskPageHeaderProps {
  organizationId: string;
  heading: string;
  subtitle: string;
  activeConversationId: string | null;
  activeConversation?: ShareConversation;
  preparingPrint: boolean;
  onOpenConversations: () => void;
  onExportMarkdown: () => void;
  onExportPdf: () => void;
  onNewConversation: () => void;
}

export function AskPageHeader({
  organizationId,
  heading,
  subtitle,
  activeConversationId,
  activeConversation,
  preparingPrint,
  onOpenConversations,
  onExportMarkdown,
  onExportPdf,
  onNewConversation,
}: Readonly<AskPageHeaderProps>) {
  const t = useT();

  return (
    <div className="flex shrink-0 items-center gap-1 border-b px-2 py-2 sm:px-3">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('ask.conversations')}
        className="lg:hidden"
        onClick={onOpenConversations}
      >
        <PanelLeft className="size-4" />
      </Button>

      <div className="min-w-0 flex-1 px-1">
        <h1 className="truncate text-sm font-semibold sm:text-base">
          {heading}
        </h1>
        <p className="hidden truncate text-[11px] text-muted-foreground sm:block sm:text-xs">
          {subtitle}
        </p>
      </div>

      {activeConversation ? (
        <ConversationShare
          organizationId={organizationId}
          conversation={activeConversation}
        />
      ) : null}

      {activeConversationId !== null && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              disabled={preparingPrint}
              aria-label={
                preparingPrint
                  ? t('ask.exportPreparing')
                  : t('ask.exportConversation')
              }
            >
              {preparingPrint ? <Spinner /> : <Download className="size-4" />}
              <span className="hidden sm:inline">
                {preparingPrint
                  ? t('ask.exportPreparing')
                  : t('ask.exportConversation')}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onExportMarkdown}>
              <FileText className="size-4" />
              {t('ask.exportMarkdown')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onExportPdf}>
              <Printer className="size-4" />
              {t('ask.exportPdf')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <Button
        variant="ghost"
        size="icon"
        aria-label={t('ask.newConversation')}
        className="lg:hidden"
        onClick={onNewConversation}
      >
        <SquarePen className="size-4" />
      </Button>
    </div>
  );
}
