import type { OrganizationActivityListResponse } from '@knowledgehub/shared-types';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '~/components/empty-state';
import { RouteError } from '~/components/route-states';
import { QueryRefreshIndicator } from '~/components/query-refresh-indicator';
import { Button } from '~/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import { useQueryErrorToast } from '~/hooks/use-error-toast';
import { formatActivity } from '~/lib/activity-format';
import { activityApi } from '~/lib/api/activity';
import { queryKeys } from '~/lib/api/query-keys';
import { formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';

const ACTIVITY_PAGE_SIZE = 10;

export function OrganizationActivity({
  organizationId,
}: {
  organizationId: string;
}) {
  const t = useT();
  const [pageIndex, setPageIndex] = useState(0);
  const activity = useInfiniteQuery({
    queryKey: queryKeys.organizations.activity.feed(
      organizationId,
      ACTIVITY_PAGE_SIZE,
    ),
    queryFn: ({ pageParam }) =>
      activityApi.list(organizationId, {
        cursor: pageParam,
        limit: ACTIVITY_PAGE_SIZE,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  useQueryErrorToast(activity.error, () => void activity.refetch());

  const pages = activity.data?.pages ?? [];
  const currentIndex = Math.min(pageIndex, Math.max(pages.length - 1, 0));
  const currentPage = pages[currentIndex];
  const hasPreviousPage = currentIndex > 0;
  const hasLoadedNextPage = currentIndex < pages.length - 1;
  const hasNextPage = hasLoadedNextPage || activity.hasNextPage;

  async function goToNextPage() {
    if (!hasLoadedNextPage) {
      const result = await activity.fetchNextPage();
      if (result.isError) return;
    }
    setPageIndex(currentIndex + 1);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div className="space-y-1.5">
          <CardTitle>{t('orgSettings.activity')}</CardTitle>
          <CardDescription>
            {t('orgSettings.activityDescription')}
          </CardDescription>
        </div>
        <QueryRefreshIndicator
          isFetching={activity.isFetching}
          isPending={activity.isPending}
        />
      </CardHeader>
      <CardContent className="space-y-4">
        <ActivityListBody
          isPending={activity.isPending}
          isError={activity.isError}
          activities={currentPage?.activities}
          onRetry={() => void activity.refetch()}
        />
        {hasPreviousPage || hasNextPage ? (
          <ActivityPagination
            currentIndex={currentIndex}
            hasPreviousPage={hasPreviousPage}
            hasNextPage={hasNextPage}
            isFetchingNextPage={activity.isFetchingNextPage}
            onPrevious={() => setPageIndex(currentIndex - 1)}
            onNext={() => void goToNextPage()}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

function ActivityListBody({
  isPending,
  isError,
  activities,
  onRetry,
}: Readonly<{
  isPending: boolean;
  isError: boolean;
  activities: OrganizationActivityListResponse['activities'] | undefined;
  onRetry: () => void;
}>) {
  const t = useT();
  const locale = useLocale();

  if (isPending) {
    return <Skeleton className="h-24 w-full" />;
  }

  if (isError && activities === undefined) {
    return (
      <RouteError
        title={t('orgSettings.activityLoadError')}
        onRetry={onRetry}
      />
    );
  }

  if (activities === undefined || activities.length === 0) {
    return <EmptyState icon={History} title={t('orgSettings.noActivity')} />;
  }

  return (
    <ul className="space-y-4">
      {activities.map((item) => (
        <li key={item.id} className="text-sm">
          <p className="wrap-anywhere">{formatActivity(item, t)}</p>
          <p className="text-muted-foreground">
            {formatDateTime(item.createdAt, locale)}
          </p>
        </li>
      ))}
    </ul>
  );
}

function ActivityPagination({
  currentIndex,
  hasPreviousPage,
  hasNextPage,
  isFetchingNextPage,
  onPrevious,
  onNext,
}: Readonly<{
  currentIndex: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onPrevious: () => void;
  onNext: () => void;
}>) {
  const t = useT();

  return (
    <div className="flex items-center justify-between gap-2 border-t pt-4">
      <Button
        variant="outline"
        size="sm"
        disabled={!hasPreviousPage || isFetchingNextPage}
        onClick={onPrevious}
      >
        <ChevronLeft />
        {t('orgSettings.activityPreviousPage')}
      </Button>
      <span
        className="text-sm tabular-nums text-muted-foreground"
        aria-live="polite"
      >
        {isFetchingNextPage
          ? t('orgSettings.loading')
          : t('orgSettings.activityPage', { page: currentIndex + 1 })}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={!hasNextPage || isFetchingNextPage}
        onClick={onNext}
      >
        {t('orgSettings.activityNextPage')}
        <ChevronRight />
      </Button>
    </div>
  );
}
