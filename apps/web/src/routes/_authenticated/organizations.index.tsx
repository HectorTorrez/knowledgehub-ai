import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createFileRoute,
  Link,
  useRouter,
  useRouterState,
} from '@tanstack/react-router';
import { ChevronRight, Building2, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { EmptyState } from '~/components/empty-state';
import { RouteError } from '~/components/route-states';
import { PageHeader } from '~/components/page-header';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Skeleton } from '~/components/ui/skeleton';
import { useToast } from '~/components/ui/toast';
import { useIsDemoAccount } from '~/hooks/use-auth';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import { organizationsApi } from '~/lib/api/organizations';
import { queryKeys } from '~/lib/api/query-keys';
import { formatRole } from '~/lib/format';
import { useT } from '~/lib/i18n/hooks';
import { createTranslator } from '~/lib/i18n/translate';
import { pageHead } from '~/lib/seo';
import { organizationNameSchema } from '~/lib/validation';

export const Route = createFileRoute('/_authenticated/organizations/')({
  head: ({ match }) => {
    const t = createTranslator(match.context.locale);
    return pageHead({
      title: t('orgs.pageTitle'),
      description: t('orgs.pageDescription'),
    });
  },
  component: OrganizationsPage,
});

function OrganizationsPage() {
  const t = useT();
  const client = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const reportError = useReportError();
  const [name, setName] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const canCreateOrganization = !useIsDemoAccount();
  const hash = useRouterState({ select: (state) => state.location.hash });
  useEffect(() => {
    if (hash === 'create' && canCreateOrganization) setCreateOpen(true);
  }, [hash, canCreateOrganization]);

  const organizations = useQuery({
    queryKey: queryKeys.organizations.list(),
    queryFn: () => organizationsApi.list(),
  });
  useQueryErrorToast(organizations.error, () => void organizations.refetch());

  const create = useMutation({
    mutationFn: (organizationName: string) =>
      organizationsApi.create({ name: organizationName }),
    onSuccess: (data) => {
      toast({
        variant: 'success',
        title: t('orgs.created'),
        description: t('orgs.createdDescription', {
          name: data.organization.name,
        }),
      });

      return client.invalidateQueries({
        queryKey: queryKeys.organizations.all,
      });
    },
    onError: (error) => reportError(error),
  });

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending) return;

    const result = organizationNameSchema(t).safeParse({ name });

    if (!result.success) {
      reportError(
        new Error(
          result.error.issues[0]?.message ?? t('validation.invalidInput'),
        ),
      );
      return;
    }

    try {
      const created = await create.mutateAsync(result.data.name);
      await router.navigate({
        to: '/organizations/$organizationId',
        params: { organizationId: created.organization.id },
      });
      setName('');
      setCreateOpen(false);
    } catch {
      return;
    }
  }

  const hasOrganizations =
    organizations.data !== undefined &&
    organizations.data.organizations.length > 0;

  return (
    <Dialog open={createOpen} onOpenChange={setCreateOpen}>
      <div className="space-y-8">
        <PageHeader
          title={t('orgs.title')}
          action={
            canCreateOrganization ? (
              <DialogTrigger asChild>
                <Button>
                  <Plus />
                  {t('orgs.newOrganization')}
                </Button>
              </DialogTrigger>
            ) : undefined
          }
        />

        {organizations.isPending ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-24 rounded-xl" />
            ))}
          </div>
        ) : null}

        {organizations.isError ? (
          <RouteError
            title={t('orgs.loadError')}
            onRetry={() => void organizations.refetch()}
          />
        ) : null}

        {organizations.isSuccess && !hasOrganizations ? (
          <EmptyState
            icon={Building2}
            title={t('orgs.emptyTitle')}
            description={t('orgs.emptyDescription')}
            action={
              canCreateOrganization ? (
                <DialogTrigger asChild>
                  <Button>
                    <Plus />
                    {t('orgs.createOrganization')}
                  </Button>
                </DialogTrigger>
              ) : undefined
            }
          />
        ) : null}

        {hasOrganizations ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {organizations.data?.organizations.map((organization) => (
              <Link
                key={organization.id}
                to="/organizations/$organizationId"
                params={{ organizationId: organization.id }}
                className="group outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
              >
                <Card className="h-full transition-colors group-hover:border-foreground/20 group-hover:bg-accent/40">
                  <CardContent className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <h2
                        className="truncate font-semibold tracking-tight"
                        title={organization.name}
                      >
                        {organization.name}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatRole(organization.role, t)}
                      </p>
                    </div>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('orgs.createTitle')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('orgs.createDescription')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCreate} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="organization-name">{t('orgs.nameLabel')}</Label>
            <Input
              id="organization-name"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('orgs.namePlaceholder')}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {t('common.cancel')}
              </Button>
            </DialogClose>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending
                ? t('orgs.creating')
                : t('orgs.createOrganization')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
