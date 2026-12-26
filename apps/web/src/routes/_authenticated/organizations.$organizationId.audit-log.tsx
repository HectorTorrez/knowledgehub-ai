import type { OrganizationActivityItem } from '@knowledgehub/shared-types';
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { History } from 'lucide-react';
import { EmptyState } from '~/components/empty-state';
import { MemberPicker, type MemberOption } from '~/components/member-picker';
import { RouteError } from '~/components/route-states';
import { useQueryErrorToast } from '~/hooks/use-error-toast';
import { DatePicker } from '~/components/date-picker';
import { PageHeader } from '~/components/page-header';
import { Button } from '~/components/ui/button';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Skeleton } from '~/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { activityApi } from '~/lib/api/activity';
import { organizationsApi } from '~/lib/api/organizations';
import { queryKeys } from '~/lib/api/query-keys';
import { activityActionLabel, formatActivity } from '~/lib/activity-format';
import { auditCsv } from '~/lib/audit-csv';
import { memberDisplayName } from '~/lib/member-name';
import { formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';

export const Route = createFileRoute(
  '/_authenticated/organizations/$organizationId/audit-log',
)({
  validateSearch: parseAuditSearch,
  component: AuditLogPage,
});

interface AuditSearch {
  action?: OrganizationActivityItem['action'];
  actor?: string;
  from?: string;
  to?: string;
}

const actions: OrganizationActivityItem['action'][] = [
  'MEMBER_ADDED',
  'MEMBER_REMOVED',
  'MEMBER_ROLE_CHANGED',
  'MEMBER_LEFT',
  'INVITATION_CREATED',
  'INVITATION_REVOKED',
  'INVITATION_ACCEPTED',
  'ORGANIZATION_RENAMED',
  'DOCUMENT_UPLOADED',
  'DOCUMENT_RENAMED',
  'DOCUMENT_DELETED',
  'CONVERSATION_SHARED',
  'CONVERSATION_UNSHARED',
  'DOCUMENT_REPROCESSED',
  'DOCUMENT_REVIEW_UPDATED',
];

function parseDate(value: unknown): string | undefined {
  return typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value))
    ? value
    : undefined;
}

function parseAuditSearch(search: Record<string, unknown>): AuditSearch {
  const action = actions.find((value) => value === search.action);
  const from = parseDate(search.from);
  const to = parseDate(search.to);
  return {
    ...(action ? { action } : {}),
    ...(typeof search.actor === 'string' && search.actor
      ? { actor: search.actor }
      : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
}

function AuditLogPage() {
  const t = useT();
  const locale = useLocale();
  const { organizationId } = Route.useParams();
  const {
    action = '',
    actor: actorId = '',
    from = '',
    to = '',
  } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [pickedActor, setPickedActor] = useState<MemberOption | null>(null);
  const hasFilters = Boolean(action || actorId || from || to);
  function setFilters(change: AuditSearch) {
    void navigate({
      search: (current) => ({ ...current, ...change }),
      replace: true,
    });
  }
  const organization = useQuery({
    queryKey: queryKeys.organizations.detail(organizationId),
    queryFn: () => organizationsApi.detail(organizationId),
  });
  const allowed =
    organization.data?.organization.capabilities.includes('members.manage') ??
    false;
  const activity = useInfiniteQuery({
    queryKey: queryKeys.organizations.activity.auditLog(organizationId, {
      action,
      actorId,
      from,
      to,
    }),
    queryFn: ({ pageParam }) =>
      activityApi.list(organizationId, {
        cursor: pageParam,
        action,
        actorId,
        from: from ? new Date(`${from}T00:00:00`).toISOString() : '',
        to: to ? new Date(`${to}T23:59:59.999`).toISOString() : '',
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    enabled: allowed,
  });
  useQueryErrorToast(organization.error, () => void organization.refetch());
  useQueryErrorToast(activity.error, () => void activity.refetch());
  const rows = activity.data?.pages.flatMap((page) => page.activities) ?? [];
  const listedActor = rows.find((row) => row.actor?.id === actorId)?.actor;
  const actor = resolveActor();
  function resolveActor(): MemberOption | null {
    if (!actorId) return null;
    if (pickedActor?.userId === actorId) return pickedActor;
    return {
      userId: actorId,
      name: listedActor
        ? memberDisplayName(listedActor)
        : t('auditLog.selectedMember'),
    };
  }
  function clearFilters() {
    void navigate({ search: {}, replace: true });
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([auditCsv(rows, t, locale)], {
        type: 'text/csv;charset=utf-8',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `audit-log-${(organization.data?.organization.name ?? 'workspace').replace(/[^a-zA-Z0-9-]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
  if (organization.isPending) return <Skeleton className="h-32 w-full" />;
  if (organization.isError)
    return (
      <RouteError
        title={t('auditLog.workspaceError')}
        onRetry={() => void organization.refetch()}
      />
    );
  if (!allowed)
    return (
      <PageHeader
        title={t('auditLog.notAllowedTitle')}
        description={t('auditLog.notAllowedDescription')}
      />
    );
  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.auditLog')}
        action={
          <Button variant="outline" onClick={download} disabled={!rows.length}>
            {t('auditLog.exportCsv')}
          </Button>
        }
      />
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="audit-action">{t('auditLog.action')}</Label>
          <Select
            value={action || 'all'}
            onValueChange={(value) =>
              setFilters({ action: actions.find((item) => item === value) })
            }
          >
            <SelectTrigger id="audit-action" className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('auditLog.allActions')}</SelectItem>
              {actions.map((value) => (
                <SelectItem key={value} value={value}>
                  {activityActionLabel(value, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="audit-actor">{t('auditLog.actor')}</Label>
          <MemberPicker
            id="audit-actor"
            organizationId={organizationId}
            value={actor}
            onChange={(member) => {
              setPickedActor(member);
              setFilters({ actor: member?.userId });
            }}
            noneLabel={t('auditLog.allActors')}
            className="sm:w-64"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="audit-from">{t('auditLog.fromDate')}</Label>
          <DatePicker
            id="audit-from"
            ariaLabel={t('auditLog.fromDate')}
            value={from}
            onChange={(value) => setFilters({ from: value || undefined })}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="audit-to">{t('auditLog.toDate')}</Label>
          <DatePicker
            id="audit-to"
            ariaLabel={t('auditLog.toDate')}
            value={to}
            onChange={(value) => setFilters({ to: value || undefined })}
          />
        </div>
        {hasFilters ? (
          <Button variant="ghost" onClick={clearFilters}>
            {t('auditLog.clearFilters')}
          </Button>
        ) : null}
      </div>
      {activity.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : activity.isError ? (
        <RouteError
          title={t('auditLog.activityError')}
          onRetry={() => void activity.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={History}
          title={t('auditLog.noActivityTitle')}
          description={
            hasFilters ? t('auditLog.noActivityDescription') : undefined
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-48">{t('auditLog.time')}</TableHead>
              <TableHead>{t('auditLog.activity')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="align-top text-muted-foreground">
                  {formatDateTime(row.createdAt, locale)}
                </TableCell>
                <TableCell className="wrap-anywhere whitespace-normal">
                  {formatActivity(row, t)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {activity.hasNextPage ? (
        <Button
          variant="outline"
          disabled={activity.isFetchingNextPage}
          onClick={() => void activity.fetchNextPage()}
        >
          {t('orgSettings.loadMore')}
        </Button>
      ) : null}
    </div>
  );
}
