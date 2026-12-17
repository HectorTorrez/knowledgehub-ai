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

  const visible = !isPending && (isFetching || isPlaceholderData);

  return (
    <span
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
      className={cn(
        'inline-flex h-5 items-center gap-1.5 text-xs text-muted-foreground',
        !visible && 'pointer-events-none invisible select-none',
        className,
      )}
    >
      {visible ? (
        <>
          <Spinner className="size-3" />
          <span>
            {isPlaceholderData
              ? t('states.showingPrevious')
              : t('states.refreshing')}
          </span>
        </>
      ) : null}
    </span>
  );
}
