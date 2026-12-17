import type {
  CreateUserApiKeyRequest,
  ListPageQuery,
  UserApiKeyListResponse,
  UserApiKeySummary,
} from '@knowledgehub/shared-types';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryKey,
} from '@tanstack/react-query';
import { Check, Copy, KeyRound, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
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
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { buttonVariants } from '~/components/ui/button-variants';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Skeleton } from '~/components/ui/skeleton';
import { useToast } from '~/components/ui/toast';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import { API_BASE_URL } from '~/lib/config';
import { formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';
import {
  MCP_CLIENTS,
  buildMcpClientConfig,
  type McpClient,
  type McpClientConfig,
} from '~/lib/mcp-client-config';
import { LoadMoreButton } from '~/components/load-more-button';

type ApiKeySummary = UserApiKeySummary;
type ApiKeyListResponse = UserApiKeyListResponse;

export interface ApiKeyManagerProps {
  title: string;
  description: string;
  emptyText: string;
  revokeDescription: (name: string) => string;
  queryKey: QueryKey;
  list: (query: ListPageQuery) => Promise<ApiKeyListResponse>;
  create: (input: CreateUserApiKeyRequest) => Promise<{ plaintextKey: string }>;
  revoke: (apiKeyId: string) => Promise<void>;
}

type ExpirationChoice = 'never' | '30' | '90' | '365';
type CopyTarget = 'endpoint' | 'key' | 'config';

const MCP_CLIENT_LABELS: Record<McpClient, string | null> = {
  'claude-code': 'Claude Code',
  cursor: 'Cursor',
  vscode: 'VS Code',
  'claude-desktop': 'Claude Desktop',
  codex: 'Codex',
  generic: null,
};

const COPY_TOAST_KEYS = {
  endpoint: 'apiKeys.endpointCopied',
  key: 'apiKeys.keyCopied',
  config: 'apiKeys.configCopied',
} as const;

function resolveKeyStatus(
  key: ApiKeySummary,
): 'active' | 'expired' | 'revoked' {
  if (key.revokedAt !== null) return 'revoked';
  if (
    key.expiresAt !== null &&
    new Date(key.expiresAt).getTime() <= Date.now()
  ) {
    return 'expired';
  }
  return 'active';
}

export function ApiKeyManager({
  title,
  description,
  emptyText,
  revokeDescription,
  queryKey,
  list,
  create,
  revoke,
}: Readonly<ApiKeyManagerProps>) {
  const t = useT();
  const client = useQueryClient();
  const { toast } = useToast();
  const reportError = useReportError();

  const [name, setName] = useState('');
  const [expiration, setExpiration] = useState<ExpirationChoice>('90');
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiKeySummary | null>(null);

  const mcpEndpoint = `${API_BASE_URL}/mcp`;

  const apiKeysKey = queryKey;
  const apiKeys = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => list({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  useQueryErrorToast(apiKeys.error, () => void apiKeys.refetch());

  const createMutation = useMutation({
    mutationFn: create,
    onSuccess: async (data) => {
      setCreatedKey(data.plaintextKey);
      setName('');
      toast({
        variant: 'success',
        title: t('apiKeys.createdTitle'),
      });
      await client.invalidateQueries({ queryKey: apiKeysKey });
    },
    onError: (error) => reportError(error),
  });

  const revokeMutation = useMutation({
    mutationFn: revoke,
    onMutate: async (apiKeyId) => {
      await client.cancelQueries({ queryKey: apiKeysKey });
      const previous =
        client.getQueryData<InfiniteData<ApiKeyListResponse>>(apiKeysKey);
      const revokedAt = new Date().toISOString();
      client.setQueryData<InfiniteData<ApiKeyListResponse>>(
        apiKeysKey,
        (current) =>
          current
            ? {
                ...current,
                pages: current.pages.map((page) => ({
                  ...page,
                  apiKeys: page.apiKeys.map((item) =>
                    item.id === apiKeyId ? { ...item, revokedAt } : item,
                  ),
                })),
              }
            : current,
      );
      setRevokeTarget(null);
      return { previous };
    },
    onSuccess: () => {
      toast({
        variant: 'success',
        title: t('apiKeys.revoked'),
      });
    },
    onError: (error, _apiKeyId, context) => {
      client.setQueryData(apiKeysKey, context?.previous);
      reportError(error);
    },
    onSettled: () => client.invalidateQueries({ queryKey: apiKeysKey }),
  });

  async function handleCopy(value: string, target: CopyTarget) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      toast({
        variant: 'success',
        title: t(COPY_TOAST_KEYS[target]),
      });
      window.setTimeout(() => {
        setCopiedTarget((current) => (current === target ? null : current));
      }, 2000);
    } catch (error) {
      reportError(error);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    const expiresInDays =
      expiration === 'never' ? null : Number.parseInt(expiration, 10);

    try {
      await createMutation.mutateAsync({ name: trimmed, expiresInDays });
    } catch {
      return;
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-4 text-muted-foreground" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {createdKey ? (
          <CreatedApiKeyBanner
            createdKey={createdKey}
            copied={copiedTarget === 'key'}
            onCopy={() => void handleCopy(createdKey, 'key')}
            onDismiss={() => setCreatedKey(null)}
          />
        ) : null}

        <McpClientSetup
          mcpEndpoint={mcpEndpoint}
          apiKey={createdKey}
          copiedTarget={copiedTarget}
          onCopy={(value, target) => void handleCopy(value, target)}
        />

        <CreateApiKeyForm
          name={name}
          expiration={expiration}
          isPending={createMutation.isPending}
          onNameChange={setName}
          onExpirationChange={setExpiration}
          onSubmit={handleCreate}
        />

        <ApiKeysList
          isPending={apiKeys.isPending}
          apiKeys={apiKeys.data?.pages.flatMap((page) => page.apiKeys)}
          hasNextPage={apiKeys.hasNextPage}
          isFetchingNextPage={apiKeys.isFetchingNextPage}
          onLoadMore={() => void apiKeys.fetchNextPage()}
          emptyText={emptyText}
          onRevoke={setRevokeTarget}
        />
      </CardContent>

      <RevokeApiKeyDialog
        revokeTarget={revokeTarget}
        revokeDescription={revokeDescription}
        isPending={revokeMutation.isPending}
        onClose={() => setRevokeTarget(null)}
        onConfirm={(id) => revokeMutation.mutate(id)}
      />
    </Card>
  );
}

function describeLocation(
  config: McpClientConfig,
  t: ReturnType<typeof useT>,
): string {
  if (config.language === 'shell') return t('apiKeys.locationTerminal');
  if (config.location === null) return t('apiKeys.locationGeneric');
  return t('apiKeys.locationFile', { file: config.location });
}

function McpClientSetup({
  mcpEndpoint,
  apiKey,
  copiedTarget,
  onCopy,
}: Readonly<{
  mcpEndpoint: string;
  apiKey: string | null;
  copiedTarget: CopyTarget | null;
  onCopy: (value: string, target: CopyTarget) => void;
}>) {
  const t = useT();
  const [client, setClient] = useState<McpClient>('claude-code');
  const config = buildMcpClientConfig(client, mcpEndpoint, apiKey);

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
      <div className="space-y-1">
        <p className="text-sm font-medium">{t('apiKeys.setupTitle')}</p>
        <p className="text-xs text-muted-foreground">
          {apiKey ? t('apiKeys.setupWithKey') : t('apiKeys.setupWithoutKey')}
        </p>
      </div>

      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        aria-label={t('apiKeys.clientLabel')}
        value={client}
        onValueChange={(value) => {
          if (value) setClient(value as McpClient);
        }}
        className="flex-wrap"
      >
        {MCP_CLIENTS.map((item) => (
          <ToggleGroupItem key={item} value={item} className="px-3">
            {MCP_CLIENT_LABELS[item] ?? t('apiKeys.clientOther')}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {describeLocation(config, t)}
          </p>
          <Button
            type="button"
            size="sm"
            variant={apiKey ? 'default' : 'outline'}
            onClick={() => onCopy(config.snippet, 'config')}
          >
            {copiedTarget === 'config' ? (
              <Check className="mr-2 size-4" />
            ) : (
              <Copy className="mr-2 size-4" />
            )}
            {t('apiKeys.copyConfig')}
          </Button>
        </div>
        <pre className="max-h-72 overflow-auto rounded-md border bg-background p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all">
          <code>{config.snippet}</code>
        </pre>
        {client === 'claude-desktop' ? (
          <p className="text-xs text-muted-foreground">
            {t('apiKeys.claudeDesktopNote')}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          {t('apiKeys.otherClients')}{' '}
          <code className="font-mono">{mcpEndpoint}</code>
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onCopy(mcpEndpoint, 'endpoint')}
        >
          {copiedTarget === 'endpoint' ? (
            <Check className="mr-2 size-4" />
          ) : (
            <Copy className="mr-2 size-4" />
          )}
          {t('apiKeys.copyEndpoint')}
        </Button>
      </div>
    </div>
  );
}

function CreatedApiKeyBanner({
  createdKey,
  copied,
  onCopy,
  onDismiss,
}: Readonly<{
  createdKey: string;
  copied: boolean;
  onCopy: () => void;
  onDismiss: () => void;
}>) {
  const t = useT();
  return (
    <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{t('apiKeys.createdTitle')}</p>
        <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
          {t('apiKeys.dismiss')}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {t('apiKeys.createdWarning')}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input readOnly value={createdKey} className="font-mono text-xs" />
        <Button type="button" onClick={onCopy}>
          {copied ? (
            <Check className="mr-2 size-4" />
          ) : (
            <Copy className="mr-2 size-4" />
          )}
          {t('apiKeys.copyKey')}
        </Button>
      </div>
    </div>
  );
}

function CreateApiKeyForm({
  name,
  expiration,
  isPending,
  onNameChange,
  onExpirationChange,
  onSubmit,
}: Readonly<{
  name: string;
  expiration: ExpirationChoice;
  isPending: boolean;
  onNameChange: (value: string) => void;
  onExpirationChange: (value: ExpirationChoice) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  const t = useT();
  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      noValidate
    >
      <div className="flex flex-1 flex-col gap-2">
        <Label htmlFor="api-key-name">{t('apiKeys.nameLabel')}</Label>
        <Input
          id="api-key-name"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder={t('apiKeys.namePlaceholder')}
          maxLength={80}
        />
      </div>
      <div className="flex w-full flex-col gap-2 sm:w-40">
        <Label htmlFor="api-key-expiration">
          {t('apiKeys.expirationLabel')}
        </Label>
        <Select
          value={expiration}
          onValueChange={(value) =>
            onExpirationChange(value as ExpirationChoice)
          }
        >
          <SelectTrigger id="api-key-expiration" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="30">{t('apiKeys.expiration30Days')}</SelectItem>
            <SelectItem value="90">{t('apiKeys.expiration90Days')}</SelectItem>
            <SelectItem value="365">
              {t('apiKeys.expiration365Days')}
            </SelectItem>
            <SelectItem value="never">
              {t('apiKeys.expirationNever')}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={isPending || name.trim().length === 0}>
        {isPending ? t('apiKeys.creating') : t('apiKeys.createButton')}
      </Button>
    </form>
  );
}

function ApiKeysList({
  isPending,
  apiKeys,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  emptyText,
  onRevoke,
}: Readonly<{
  isPending: boolean;
  apiKeys: ApiKeySummary[] | undefined;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  emptyText: string;
  onRevoke: (key: ApiKeySummary) => void;
}>) {
  const t = useT();
  const locale = useLocale();

  if (isPending) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (!apiKeys || apiKeys.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <div>
      <ul className="divide-y rounded-lg border">
        {apiKeys.map((key) => {
          const status = resolveKeyStatus(key);
          return (
            <li
              key={key.id}
              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="truncate text-sm font-medium"
                    title={key.name}
                  >
                    {key.name}
                  </span>
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                    {key.keyPrefix}…
                  </code>
                  <Badge
                    variant={status === 'active' ? 'default' : 'secondary'}
                  >
                    {status === 'active'
                      ? t('apiKeys.statusActive')
                      : status === 'expired'
                        ? t('apiKeys.statusExpired')
                        : t('apiKeys.statusRevoked')}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {key.lastUsedAt
                    ? t('apiKeys.lastUsed', {
                        date: formatDateTime(key.lastUsedAt, locale),
                      })
                    : t('apiKeys.neverUsed')}
                  {' · '}
                  {key.expiresAt
                    ? t('apiKeys.expiresOn', {
                        date: formatDateTime(key.expiresAt, locale),
                      })
                    : t('apiKeys.noExpiration')}
                </p>
              </div>

              {status === 'active' ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onRevoke(key)}
                >
                  <Trash2 className="mr-2 size-3.5" />
                  {t('apiKeys.revoke')}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      <LoadMoreButton
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </div>
  );
}

function RevokeApiKeyDialog({
  revokeTarget,
  revokeDescription,
  isPending,
  onClose,
  onConfirm,
}: Readonly<{
  revokeTarget: ApiKeySummary | null;
  revokeDescription: (name: string) => string;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (id: string) => void;
}>) {
  const t = useT();
  return (
    <AlertDialog
      open={revokeTarget !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('apiKeys.revokeTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {revokeTarget ? revokeDescription(revokeTarget.name) : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: 'destructive' })}
            disabled={isPending}
            onClick={() => {
              if (revokeTarget) {
                onConfirm(revokeTarget.id);
              }
            }}
          >
            {isPending ? t('apiKeys.revoking') : t('apiKeys.revokeConfirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
