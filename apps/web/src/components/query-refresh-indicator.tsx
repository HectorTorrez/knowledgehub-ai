import { Spinner } from '~/components/ui/spinner';
import { useT } from '~/lib/i18n/hooks';
import { cn } from '~/lib/utils';

export function QueryRefreshIndicator({
  isFetching,
  isPending,
  isPlaceholderData = false,
  className,
}: Readonly<{
  isFetching: boolean;
  isPending: boolean;
  isPlaceholderData?: boolean;
  className?: string;
}>) {
  const t = useT();

  if (isPending || (!isFetching && !isPlaceholderData)) {
    return null;
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-1.5 text-xs text-muted-foreground',
        className,
      )}
    >
      <Spinner className="size-3" />
      <span>
        {isPlaceholderData
          ? t('states.showingPrevious')
          : t('states.refreshing')}
      </span>
    </span>
  );
}
