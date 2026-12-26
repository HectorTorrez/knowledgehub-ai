import {
  CreateKnowledgeGap,
  KnowledgeGapTasks,
} from '~/components/knowledge-gap-tasks';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Button } from '~/components/ui/button';
import { RouteError } from '~/components/route-states';
import { PageHeader } from '~/components/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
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
import { formatCount, formatDateTime } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';
import { ShowMoreButton } from '~/components/show-more-button';
import { useShowMore } from '~/hooks/use-show-more';

export const Route = createFileRoute(
  '/_authenticated/organizations/$organizationId/insights',
)({
  validateSearch: (search: Record<string, unknown>): { days?: 7 | 90 } => {
    const days = Number(search.days);
    return days === 7 || days === 90 ? { days } : {};
  },
  component: InsightsPage,
});

const WINDOWS = [
  { value: '7', labelKey: 'insights.last7' },
  { value: '30', labelKey: 'insights.last30' },
  { value: '90', labelKey: 'insights.last90' },
] as const;

function InsightsPage() {
  const t = useT();
  const locale = useLocale();
  const { organizationId } = Route.useParams();
  const { days = 30 } = Route.useSearch();
  const navigate = Route.useNavigate();
  const insights = useQuery(organizationInsightsQuery(organizationId, days));
  useQueryErrorToast(insights.error, () => void insights.refetch());
  const totals = insights.data?.totals;
  const unansweredPage = useShowMore(insights.data?.unansweredQuestions);
  const feedbackPage = useShowMore(insights.data?.negativeFeedback);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('insights.title')}
        action={
          <Select
            value={String(days)}
            onValueChange={(value) => {
              const next = Number(value);
              void navigate({
                search: next === 7 || next === 90 ? { days: next } : {},
                replace: true,
              });
            }}
          >
            <SelectTrigger
              className="w-40"
              aria-label={t('insights.timeWindow')}
            >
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
        }
      />

      {insights.isPending ? (
        <div className="space-y-6">
          <Skeleton className="h-14 w-full max-w-lg" />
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
          <dl className="flex flex-wrap gap-x-10 gap-y-4">
            {(
              [
                ['questionsAsked', totals.questionsAsked],
                ['unanswered', totals.insufficientEvidence],
                ['helpful', totals.helpfulFeedback],
                ['unhelpful', totals.unhelpfulFeedback],
              ] as const
            ).map(([key, value]) => (
              <div key={key} className="flex flex-col-reverse">
                <dt className="text-sm text-muted-foreground">
                  {t(`insights.totals.${key}`)}
                </dt>
                <dd className="text-2xl font-semibold tracking-tight tabular-nums">
                  {formatCount(value, locale)}
                </dd>
              </div>
            ))}
          </dl>

          <Card>
            <CardHeader>
              <CardTitle>{t('insights.unanswered')}</CardTitle>
            </CardHeader>
            <CardContent>
              {insights.data.unansweredQuestions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('insights.noUnanswered')}
                </p>
              ) : (
                <>
                  <ul className="divide-y">
                    {unansweredPage.visible.map((item) => (
                      <li
                        className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center"
                        key={item.answerId}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="break-words">{item.question}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(item.askedAt, locale)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Button asChild variant="ghost" size="sm">
                            <Link
                              to="/organizations/$organizationId/ask"
                              params={{ organizationId }}
                              search={{ q: item.question }}
                            >
                              {t('insights.askAgain')}
                            </Link>
                          </Button>
                          <CreateKnowledgeGap
                            organizationId={organizationId}
                            answerId={item.answerId}
                          />
                        </div>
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
                <p className="text-sm text-muted-foreground">
                  {t('insights.noNegative')}
                </p>
              ) : (
                <>
                  <ul className="divide-y">
                    {feedbackPage.visible.map((item) => (
                      <li
                        className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center"
                        key={`${item.answerId}-${item.createdAt}`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="break-words">{item.question}</p>
                          {item.comment ? (
                            <p className="text-sm break-words text-muted-foreground">
                              {item.comment}
                            </p>
                          ) : null}
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(item.createdAt, locale)}
                          </p>
                        </div>
                        <CreateKnowledgeGap
                          organizationId={organizationId}
                          answerId={item.answerId}
                        />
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
