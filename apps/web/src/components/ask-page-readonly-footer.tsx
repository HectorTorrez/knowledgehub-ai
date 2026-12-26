import { Button } from '~/components/ui/button';
import { useT } from '~/lib/i18n/hooks';

export function AskReadOnlyFooter({
  creatorName,
  onFollowUpNew,
}: Readonly<{
  creatorName?: string | null;
  onFollowUpNew: () => void;
}>) {
  const t = useT();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm">
      <p>
        {t('ask.onlyCreator', {
          name: creatorName ?? t('ask.theCreator'),
        })}
      </p>
      <Button onClick={onFollowUpNew}>{t('ask.followUpNew')}</Button>
    </div>
  );
}
