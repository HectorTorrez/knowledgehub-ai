import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useRouter } from '@tanstack/react-router';
import { Info, KeyRound, Laptop, UserRound } from 'lucide-react';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { PageHeader } from '~/components/page-header';
import { PersonalApiKeys } from '~/components/personal-api-keys';
import { RouteError } from '~/components/route-states';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '~/components/ui/alert-dialog';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/ui/card';
import { Checkbox } from '~/components/ui/checkbox';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Skeleton } from '~/components/ui/skeleton';
import { useToast } from '~/components/ui/toast';
import { useSession } from '~/hooks/use-auth';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import { accountApi } from '~/lib/api/account';
import { queryKeys } from '~/lib/api/query-keys';
import { accountSessionsQuery } from '~/lib/api/query-options';
import { isApiError } from '~/lib/api/errors';
import { SESSION_QUERY_KEY } from '~/lib/auth/session';
import {
  browserNotificationsEnabled,
  setBrowserNotificationsEnabled,
} from '~/lib/document-notifications';
import { formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';
import { createTranslator } from '~/lib/i18n/translate';
import { pageHead } from '~/lib/seo';
import { changePasswordFormSchema, profileFormSchema } from '~/lib/validation';
import { ShowMoreButton } from '~/components/show-more-button';
import { useShowMore } from '~/hooks/use-show-more';

export const Route = createFileRoute('/_authenticated/settings')({
  head: ({ match }) => {
    const t = createTranslator(match.context.locale);
    return pageHead({
      title: t('account.pageTitle'),
      description: t('account.pageDescription'),
      path: '/settings',
    });
  },
  component: AccountSettingsPage,
});

const browserNotificationListeners = new Set<() => void>();

function subscribeBrowserNotifications(listener: () => void) {
  browserNotificationListeners.add(listener);
  return () => {
    browserNotificationListeners.delete(listener);
  };
}

function emitBrowserNotificationsChange() {
  for (const listener of browserNotificationListeners) {
    listener();
  }
}

function AccountSettingsPage() {
  const t = useT();
  const session = useSession();
  const user =
    session.data?.status === 'authenticated' ? session.data.user : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={t('account.title')}
        description={t('account.description')}
      />

      <BrowserNotificationsCard />
      {user?.isDemoAccount ? (
        <DemoAccountNotice />
      ) : (
        <>
          <ProfileSettingsCard user={user} />
          <PasswordSettingsCard />
          <ActiveSessionsCard />
          <PersonalApiKeys />
          <ExportDataCard />
          <DeleteAccountCard />
        </>
      )}
    </div>
  );
}

function DemoAccountNotice() {
  const t = useT();

  return (
    <Alert>
      <Info />
      <AlertTitle>{t('account.demoTitle')}</AlertTitle>
      <AlertDescription>{t('account.demoDescription')}</AlertDescription>
    </Alert>
  );
}

function BrowserNotificationsCard() {
  const t = useT();
  const browserNotifications = useSyncExternalStore(
    subscribeBrowserNotifications,
    browserNotificationsEnabled,
    () => false,
  );

  return (
    <Card>
      <CardContent className="pt-6">
        <label
          htmlFor="browser-notifications"
          className="flex cursor-pointer items-center gap-3"
        >
          <Checkbox
            id="browser-notifications"
            checked={browserNotifications}
            onCheckedChange={async (checked) => {
              const enabled =
                checked === true &&
                'Notification' in window &&
                (await Notification.requestPermission()) === 'granted';
              setBrowserNotificationsEnabled(enabled);
              emitBrowserNotificationsChange();
            }}
          />
          {t('notifications.browserToggle')}
        </label>
      </CardContent>
    </Card>
  );
}

function ProfileSettingsCard({
  user,
}: Readonly<{
  user: { firstName: string; lastName: string; email: string } | undefined;
}>) {
  const t = useT();
  const client = useQueryClient();
  const { toast } = useToast();
  const reportError = useReportError();
  const [firstNameDraft, setFirstNameDraft] = useState<string | null>(null);
  const [lastNameDraft, setLastNameDraft] = useState<string | null>(null);

  const firstName = firstNameDraft ?? user?.firstName ?? '';
  const lastName = lastNameDraft ?? user?.lastName ?? '';

  const updateProfile = useMutation({
    mutationFn: (input: { firstName: string; lastName: string }) =>
      accountApi.updateProfile(input),
    onSuccess: (data) => {
      client.setQueryData(SESSION_QUERY_KEY, {
        status: 'authenticated',
        user: data.user,
      });
      setFirstNameDraft(null);
      setLastNameDraft(null);
      toast({ variant: 'success', title: t('account.profileUpdated') });
    },
    onError: (error) => reportError(error),
  });

  async function handleProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = profileFormSchema(t).safeParse({ firstName, lastName });

    if (!result.success) {
      reportError(
        new Error(
          result.error.issues[0]?.message ?? t('validation.invalidInput'),
        ),
      );
      return;
    }

    try {
      await updateProfile.mutateAsync(result.data);
    } catch {
      return;
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserRound className="size-4 text-muted-foreground" />
          {t('account.profile')}
        </CardTitle>
        <CardDescription>{t('account.profileDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleProfile} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-first-name">
                {t('fields.firstName')}
              </Label>
              <Input
                id="profile-first-name"
                value={firstName}
                onChange={(event) => setFirstNameDraft(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-last-name">{t('fields.lastName')}</Label>
              <Input
                id="profile-last-name"
                value={lastName}
                onChange={(event) => setLastNameDraft(event.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>{t('fields.email')}</Label>
            <p className="text-sm text-muted-foreground">
              {user?.email ?? '—'}
            </p>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending
                ? t('common.saving')
                : t('account.saveProfile')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordSettingsCard() {
  const t = useT();
  const client = useQueryClient();
  const { toast } = useToast();
  const reportError = useReportError();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const changePassword = useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      accountApi.changePassword(input),
    onSuccess: async () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast({
        variant: 'success',
        title: t('account.passwordChanged'),
        description: t('account.passwordChangedDescription'),
      });
      await Promise.all([
        client.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
        client.invalidateQueries({ queryKey: queryKeys.account.sessions() }),
      ]);
    },
    onError: (error) => reportError(error),
  });

  async function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = changePasswordFormSchema(t).safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });

    if (!result.success) {
      reportError(
        new Error(
          result.error.issues[0]?.message ?? t('validation.invalidInput'),
        ),
      );
      return;
    }

    try {
      await changePassword.mutateAsync({
        currentPassword: result.data.currentPassword,
        newPassword: result.data.newPassword,
      });
    } catch {
      return;
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-4 text-muted-foreground" />
          {t('account.passwordTitle')}
        </CardTitle>
        <CardDescription>{t('account.passwordDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handlePassword} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="current-password">
              {t('account.currentPassword')}
            </Label>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-password">{t('account.newPassword')}</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">
                {t('account.confirmPassword')}
              </Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={changePassword.isPending}>
              {changePassword.isPending
                ? t('common.changing')
                : t('account.changePassword')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ActiveSessionsCard() {
  const t = useT();
  const locale = useLocale();
  const { toast } = useToast();
  const reportError = useReportError();

  const sessions = useQuery(accountSessionsQuery());
  useQueryErrorToast(sessions.error, () => void sessions.refetch());
  const sessionPage = useShowMore(sessions.data?.sessions);

  const revokeSession = useMutation({
    mutationFn: (sessionId: string) => accountApi.revokeSession(sessionId),
    onSuccess: () => {
      toast({ variant: 'success', title: t('account.sessionSignedOut') });
      return sessions.refetch();
    },
    onError: (error) => reportError(error),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Laptop className="size-4 text-muted-foreground" />
          {t('account.devices')}
        </CardTitle>
        <CardDescription>{t('account.devicesDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        {sessions.isPending ? <Skeleton className="h-24 w-full" /> : null}
        {sessions.isError ? (
          <RouteError
            title={t('account.devicesLoadError')}
            onRetry={() => void sessions.refetch()}
          />
        ) : null}
        {sessions.data ? (
          <>
            <ul className="divide-y">
              {sessionPage.visible.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="flex items-center gap-2 truncate text-sm font-medium">
                      <span
                        className="truncate"
                        title={entry.userAgent ?? undefined}
                      >
                        {entry.userAgent ?? t('account.unknownDevice')}
                      </span>
                      {entry.current ? (
                        <Badge variant="secondary">
                          {t('account.thisDevice')}
                        </Badge>
                      ) : null}
                    </p>
                    <p className="text-xs wrap-anywhere text-muted-foreground">
                      {t('account.started', {
                        date: formatDateTime(entry.createdAt, locale),
                      })}
                      {entry.lastUsedAt
                        ? ` · ${t('account.lastUsed', {
                            date: formatDateTime(entry.lastUsedAt, locale),
                          })}`
                        : ''}
                      {entry.ipAddress ? ` · ${entry.ipAddress}` : ''}
                    </p>
                  </div>
                  {!entry.current ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={revokeSession.isPending}
                      onClick={() => revokeSession.mutate(entry.id)}
                    >
                      {t('account.revoke')}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            <ShowMoreButton
              remaining={sessionPage.remaining}
              onShowMore={sessionPage.showMore}
            />
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ExportDataCard() {
  const t = useT();
  const { toast } = useToast();
  const reportError = useReportError();
  const [downloading, setDownloading] = useState(false);

  async function handleDownloadData() {
    setDownloading(true);
    try {
      const data = await accountApi.exportData();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `knowledgehub-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast({ variant: 'success', title: t('account.dataDownloaded') });
    } catch (error) {
      reportError(error);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.yourData')}</CardTitle>
        <CardDescription>{t('account.yourDataDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="outline"
          disabled={downloading}
          onClick={() => void handleDownloadData()}
        >
          {t('account.downloadData')}
        </Button>
      </CardContent>
    </Card>
  );
}

function DeleteAccountCard() {
  const t = useT();
  const client = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const reportError = useReportError();
  const [deletePassword, setDeletePassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [blocking, setBlocking] = useState<{ id: string; name: string }[]>([]);

  const deleteAccount = useMutation({
    mutationFn: () => accountApi.deleteAccount(deletePassword),
    onSuccess: async () => {
      const navigation = router.navigate({ to: '/' });
      client.clear();
      client.setQueryData(SESSION_QUERY_KEY, {
        status: 'unauthenticated',
        redirectTo: '/',
      });
      await navigation;
      toast({ variant: 'success', title: t('account.accountDeleted') });
    },
    onError: (error) => {
      if (
        isApiError(error) &&
        error.status === 409 &&
        typeof error.cause === 'object' &&
        error.cause !== null &&
        'organizations' in error.cause &&
        Array.isArray(error.cause.organizations)
      ) {
        setBlocking(
          error.cause.organizations.filter(
            (item): item is { id: string; name: string } =>
              typeof item?.id === 'string' && typeof item?.name === 'string',
          ),
        );
        return;
      }
      reportError(error);
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.dangerZone')}</CardTitle>
        <CardDescription>{t('account.dangerDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive">{t('account.deleteAccount')}</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('account.deleteAccount')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('account.deleteDescription')}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="delete-password">{t('fields.password')}</Label>
                <Input
                  id="delete-password"
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(event) => setDeletePassword(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="delete-confirmation">
                  {t('account.typeDelete')}
                </Label>
                <Input
                  id="delete-confirmation"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                />
              </div>
              {blocking.length > 0 ? (
                <div>
                  <p>{t('account.transferFirst')}</p>
                  <ul>
                    {blocking.map((org) => (
                      <li key={org.id}>
                        <Link
                          className="underline"
                          to="/organizations/$organizationId/settings"
                          params={{ organizationId: org.id }}
                        >
                          {org.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
              <Button
                variant="destructive"
                disabled={
                  !deletePassword ||
                  confirmation !== 'DELETE' ||
                  deleteAccount.isPending
                }
                onClick={() => deleteAccount.mutate()}
              >
                {t('account.deleteAccount')}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
