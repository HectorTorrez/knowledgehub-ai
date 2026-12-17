import { Button } from '~/components/ui/button';
import { formatCount } from '~/lib/format';
import { useLocale, useT } from '~/lib/i18n/hooks';

export function ShowMoreButton({
  remaining,
  onShowMore,
}: Readonly<{ remaining: number; onShowMore: () => void }>) {
  const t = useT();
  const locale = useLocale();

  if (remaining === 0) {
    return null;
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="mt-2 w-full"
      onClick={onShowMore}
    >
      {t('common.showMore', {
        count: remaining,
        remaining: formatCount(remaining, locale),
      })}
    </Button>
  );
}
