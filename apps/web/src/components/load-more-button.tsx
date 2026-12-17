import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import { useT } from '~/lib/i18n/hooks';

export function LoadMoreButton({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: Readonly<{
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}>) {
  const t = useT();

  if (!hasNextPage) {
    return null;
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="mt-2 w-full"
      onClick={onLoadMore}
      disabled={isFetchingNextPage}
    >
      {isFetchingNextPage ? <Spinner /> : null}
      {t('orgSettings.loadMore')}
    </Button>
  );
}
