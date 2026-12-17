import {
  CreateKnowledgeGap,
  KnowledgeGapTasks,
} from '~/components/knowledge-gap-tasks';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { MessageSquareText, ThumbsDown } from 'lucide-react';
import { EmptyState } from '~/components/empty-state';
import { Button } from '~/components/ui/button';
import { QueryRefreshIndicator } from '~/components/query-refresh-indicator';
import { RouteError } from '~/components/route-states';
import { PageHeader } from '~/components/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Skeleton } from '~/components/ui/skeleton';
import { useQueryErrorToast } from '~/hooks/use-error-toast';
import { organizationInsightsQuery } from '~/lib/api/query-options';
import { formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';
import { ShowMoreButton } from '~/components/show-more-button';
import { useShowMore } from '~/hooks/use-show-more';

export const Route = createFileRoute(
  '/_authenticated/organizations/$organizationId/insights',
)({ component: InsightsPage });

const WINDOWS = [
  { value: '7', labelKey: 'insights.last7' },
  { value: '30', labelKey: 'insights.last30' },
  { value: '90', labelKey: 'insights.last90' },
] as const;

function InsightsPage() {
  const t = useT();
  const locale = useLocale();
  const { organizationId } = Route.useParams();
  const [days, setDays] = useState(30);
  const insights = useQuery(organizationInsightsQuery(organizationId, days));
  useQueryErrorToast(insights.error, () => void insights.refetch());
  const totals = insights.data?.totals;
  const unansweredPage = useShowMore(insights.data?.unansweredQuestions);
  const feedbackPage = useShowMore(insights.data?.negativeFeedback);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('insights.title')}
        description={t('insights.description')}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="insights-window">{t('insights.timeWindow')}</Label>
        <Select
          value={String(days)}
          onValueChange={(value) => setDays(Number(value))}
        >
          <SelectTrigger id="insights-window" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {WINDOWS.map((window) => (
              <SelectItem key={window.value} value={window.value}>
                {t(window.labelKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <QueryRefreshIndicator
          isFetching={insights.isFetching}
          isPending={insights.isPending}
          isPlaceholderData={insights.isPlaceholderData}
        />
      </div>

      {insights.isPending ? (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : null}
      {insights.isError ? (
        <RouteError
          title={t('insights.loadError')}
          onRetry={() => void insights.refetch()}
        />
      ) : null}

      {totals && insights.data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { key: 'questionsAsked' as const, value: totals.questionsAsked },
              { key: 'answered' as const, value: totals.answered },
              {
                key: 'insufficientEvidence' as const,
                value: totals.insufficientEvidence,
              },
              { key: 'helpful' as const, value: totals.helpfulFeedback },
              { key: 'unhelpful' as const, value: totals.unhelpfulFeedback },
            ].map(({ key, value }) => (
              <Card key={key}>
                <CardContent className="p-4 pt-4 sm:p-6 sm:pt-6">
                  <p className="text-xs text-muted-foreground">
                    {t(`insights.totals.${key}`)}
                  </p>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums">
                    {value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t('insights.unanswered')}</CardTitle>
            </CardHeader>
            <CardContent>
              {insights.data.unansweredQuestions.length === 0 ? (
                <EmptyState
                  icon={MessageSquareText}
                  title={t('insights.noUnanswered')}
                  description={t('insights.noUnansweredDescription')}
                  action={
                    <Button asChild>
                      <Link
                        to="/organizations/$organizationId/ask"
                        params={{ organizationId }}
                      >
                        {t('overview.askQuestion')}
                      </Link>
                    </Button>
                  }
                />
              ) : (
                <>
                  <ul className="divide-y">
                    {unansweredPage.visible.map((item) => (
                      <li className="py-3" key={item.answerId}>
                        <p className="break-words">{item.question}</p>
                        <CreateKnowledgeGap
                          organizationId={organizationId}
                          answerId={item.answerId}
                        />
                        <Link
                          className="text-sm text-brand underline"
                          to="/organizations/$organizationId/ask"
                          params={{ organizationId }}
                          search={{ q: item.question }}
                        >
                          {t('insights.askAgain')}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(item.askedAt, locale)}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <ShowMoreButton
                    remaining={unansweredPage.remaining}
                    onShowMore={unansweredPage.showMore}
                  />
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('insights.negative')}</CardTitle>
            </CardHeader>
            <CardContent>
              {insights.data.negativeFeedback.length === 0 ? (
                <EmptyState
                  icon={ThumbsDown}
                  title={t('insights.noNegative')}
                  description={t('insights.noNegativeDescription')}
                  action={
                    <Button asChild>
                      <Link
                        to="/organizations/$organizationId/ask"
                        params={{ organizationId }}
                      >
                        {t('overview.askQuestion')}
                      </Link>
                    </Button>
                  }
                />
              ) : (
                <>
                  <ul className="divide-y">
                    {feedbackPage.visible.map((item) => (
                      <li
                        className="py-3"
                        key={`${item.answerId}-${item.createdAt}`}
                      >
                        <p className="break-words">{item.question}</p>
                        <CreateKnowledgeGap
                          organizationId={organizationId}
                          answerId={item.answerId}
                        />
                        {item.comment ? (
                          <p className="text-sm break-words">{item.comment}</p>
                        ) : null}
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(item.createdAt, locale)}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <ShowMoreButton
                    remaining={feedbackPage.remaining}
                    onShowMore={feedbackPage.showMore}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
      {!insights.isError ? (
        <KnowledgeGapTasks organizationId={organizationId} />
      ) : null}
    </div>
  );
}
