import type {
  ConversationSummary,
  DocumentSummary,
} from '@knowledgehub/shared-types';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Search } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '~/components/ui/button';
import { Badge } from '~/components/ui/badge';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '~/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '~/components/ui/dialog';
import { conversationsApi } from '~/lib/api/conversations';
import { documentsApi } from '~/lib/api/documents';
import { queryKeys } from '~/lib/api/query-keys';
import { shortcutLabel } from '~/lib/shortcut-label';
import { writeAskDraft } from '~/lib/ask-draft';
import { useIsDemoAccount } from '~/hooks/use-auth';
import { useT } from '~/lib/i18n/hooks';

const noopSubscribe = () => () => {};
const getServerShortcut = () => 'Ctrl K';
const getClientShortcut = () => shortcutLabel(navigator.platform);

export function CommandPalette({
  organizationId,
  organizations,
  canViewInsights,
  toggleTheme,
  logout,
}: Readonly<{
  organizationId?: string;
  organizations: Array<{ id: string; name: string }>;
  canViewInsights: boolean;
  toggleTheme: () => void;
  logout: () => void;
}>) {
  const t = useT();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const shortcut = useSyncExternalStore(
    noopSubscribe,
    getClientShortcut,
    getServerShortcut,
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() === 'k' &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const documents = useQuery({
    queryKey: queryKeys.organizations.documents.palette(
      organizationId ?? '',
      debounced,
    ),
    queryFn: ({ signal }) =>
      documentsApi.list(organizationId!, { q: debounced, limit: 8, signal }),
    enabled: open && !!organizationId && debounced.length >= 2,
    placeholderData: keepPreviousData,
  });
  const conversations = useQuery({
    queryKey: queryKeys.organizations.conversations.palette(
      organizationId ?? '',
    ),
    queryFn: ({ signal }) =>
      conversationsApi.list(organizationId!, { limit: 8, signal }),
    enabled: open && !!organizationId,
  });

  function go(href: string) {
    setOpen(false);
    setQuery('');
    void navigate({ href });
  }

  const base = `/organizations/${organizationId}`;
  const text = query.trim();

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="ml-auto gap-2"
        onClick={() => setOpen(true)}
      >
        <Search className="size-4" />
        <span>{t('commandPalette.openButton')}</span>
        <span className="text-xs text-muted-foreground">{shortcut}</span>
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value) setQuery('');
        }}
      >
        <DialogContent
          animated={false}
          className="h-dvh max-h-dvh max-w-none rounded-none p-0 sm:h-auto sm:max-h-[80dvh] sm:max-w-lg sm:rounded-lg"
        >
          <DialogTitle className="sr-only">
            {t('commandPalette.title')}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t('commandPalette.description')}
          </DialogDescription>
          <Command>
            <CommandInput
              placeholder={t('commandPalette.placeholder')}
              value={query}
              onValueChange={setQuery}
            />
            <CommandList className="max-h-none flex-1 sm:max-h-[60dvh]">
              <CommandEmpty>{t('commandPalette.empty')}</CommandEmpty>
              <NavigationGroup
                organizationId={organizationId}
                base={base}
                canViewInsights={canViewInsights}
                onSelect={go}
              />
              <OrganizationsGroup organizations={organizations} onSelect={go} />
              {organizationId && debounced.length >= 2 ? (
                <DocumentsGroup
                  base={base}
                  isFetching={documents.isFetching}
                  isError={documents.isError}
                  documents={documents.data?.documents}
                  onSelect={go}
                />
              ) : null}
              {organizationId ? (
                <ConversationsGroup
                  base={base}
                  isLoading={conversations.isLoading}
                  isError={conversations.isError}
                  conversations={conversations.data?.conversations}
                  onSelect={go}
                />
              ) : null}
              <ActionsGroup
                organizationId={organizationId}
                base={base}
                text={text}
                onSelect={go}
                onToggleTheme={() => {
                  setOpen(false);
                  toggleTheme();
                }}
                onLogout={() => {
                  setOpen(false);
                  logout();
                }}
              />
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}

function NavigationGroup({
  organizationId,
  base,
  canViewInsights,
  onSelect,
}: Readonly<{
  organizationId?: string;
  base: string;
  canViewInsights: boolean;
  onSelect: (href: string) => void;
}>) {
  const t = useT();
  const orgItems = organizationId
    ? [
        { label: t('nav.overview'), path: '' },
        { label: t('nav.documents'), path: '/documents' },
        { label: t('nav.ask'), path: '/ask' },
        { label: t('nav.search'), path: '/search' },
        ...(canViewInsights
          ? [{ label: t('nav.insights'), path: '/insights' }]
          : []),
        { label: t('nav.settings'), path: '/settings' },
      ]
    : [];

  return (
    <CommandGroup heading={t('shortcuts.groups.navigation')}>
      {orgItems.map((item) => (
        <CommandItem
          key={item.path}
          onSelect={() => onSelect(base + item.path)}
        >
          {item.label}
        </CommandItem>
      ))}
      <CommandItem onSelect={() => onSelect('/settings')}>
        {t('nav.accountSettings')}
      </CommandItem>
    </CommandGroup>
  );
}

function OrganizationsGroup({
  organizations,
  onSelect,
}: Readonly<{
  organizations: Array<{ id: string; name: string }>;
  onSelect: (href: string) => void;
}>) {
  const t = useT();
  const canCreateOrganization = !useIsDemoAccount();

  return (
    <CommandGroup heading={t('nav.organizations')}>
      {organizations.map((org) => (
        <CommandItem
          key={org.id}
          value={`organization ${org.name} ${org.id}`}
          onSelect={() => onSelect(`/organizations/${org.id}`)}
        >
          {org.name}
        </CommandItem>
      ))}
      {canCreateOrganization ? (
        <CommandItem onSelect={() => onSelect('/organizations#create')}>
          {t('nav.createOrganization')}
        </CommandItem>
      ) : null}
    </CommandGroup>
  );
}

function DocumentsGroup({
  base,
  isFetching,
  isError,
  documents,
  onSelect,
}: Readonly<{
  base: string;
  isFetching: boolean;
  isError: boolean;
  documents: DocumentSummary[] | undefined;
  onSelect: (href: string) => void;
}>) {
  const t = useT();

  return (
    <CommandGroup heading={t('nav.documents')}>
      {isFetching ? (
        <p className="px-2 py-2 text-sm text-muted-foreground">
          {t('commandPalette.searchingDocuments')}
        </p>
      ) : null}
      {isError ? (
        <p className="px-2 py-2 text-sm text-destructive">
          {t('commandPalette.documentsError')}
        </p>
      ) : null}
      {documents?.map((doc) => (
        <CommandItem
          key={doc.id}
          value={`document ${doc.title} ${doc.id}`}
          onSelect={() => onSelect(`${base}/documents/${doc.id}`)}
        >
          {doc.title}
          <Badge variant="secondary" className="ml-auto">
            {t(`documentStatus.${doc.status}`)}
          </Badge>
        </CommandItem>
      ))}
      {documents?.length === 0 ? (
        <p className="px-2 py-2 text-sm text-muted-foreground">
          {t('commandPalette.noMatchingDocuments')}
        </p>
      ) : null}
    </CommandGroup>
  );
}

function ConversationsGroup({
  base,
  isLoading,
  isError,
  conversations,
  onSelect,
}: Readonly<{
  base: string;
  isLoading: boolean;
  isError: boolean;
  conversations: ConversationSummary[] | undefined;
  onSelect: (href: string) => void;
}>) {
  const t = useT();

  return (
    <CommandGroup heading={t('commandPalette.conversations')}>
      {isLoading ? (
        <p className="px-2 py-2 text-sm text-muted-foreground">
          {t('commandPalette.loadingConversations')}
        </p>
      ) : null}
      {isError ? (
        <p className="px-2 py-2 text-sm text-destructive">
          {t('commandPalette.conversationsError')}
        </p>
      ) : null}
      {conversations?.map((conversation) => (
        <CommandItem
          key={conversation.id}
          value={`conversation ${conversation.title ?? t('commandPalette.untitledConversation')} ${conversation.id}`}
          onSelect={() =>
            onSelect(
              `${base}/ask?conversation=${encodeURIComponent(conversation.id)}`,
            )
          }
        >
          {conversation.title ?? t('commandPalette.untitledConversation')}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

function ActionsGroup({
  organizationId,
  base,
  text,
  onSelect,
  onToggleTheme,
  onLogout,
}: Readonly<{
  organizationId?: string;
  base: string;
  text: string;
  onSelect: (href: string) => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}>) {
  const t = useT();

  return (
    <CommandGroup heading={t('commandPalette.actions')}>
      {organizationId && text ? (
        <>
          <CommandItem
            value={t('commandPalette.askQuestion', { text })}
            onSelect={() => {
              writeAskDraft(organizationId, undefined, text);
              onSelect(`${base}/ask?q=${encodeURIComponent(text)}`);
            }}
          >
            {t('commandPalette.askQuestion', { text })}
          </CommandItem>
          <CommandItem
            value={t('commandPalette.searchDocumentsFor', { text })}
            onSelect={() =>
              onSelect(`${base}/search?q=${encodeURIComponent(text)}`)
            }
          >
            {t('commandPalette.searchDocumentsFor', { text })}
          </CommandItem>
        </>
      ) : null}
      {organizationId ? (
        <CommandItem onSelect={() => onSelect(`${base}/documents#upload`)}>
          {t('commandPalette.uploadDocuments')}
        </CommandItem>
      ) : null}
      <CommandItem onSelect={onToggleTheme}>
        {t('commandPalette.toggleTheme')}
      </CommandItem>
      <CommandItem onSelect={onLogout}>
        {t('commandPalette.logOut')}
      </CommandItem>
    </CommandGroup>
  );
}
