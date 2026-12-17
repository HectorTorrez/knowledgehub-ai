import { Button } from '~/components/ui/button';
import { Textarea } from '~/components/ui/textarea';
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
    <div className="space-y-2 border-t p-4 text-sm">
      <Textarea
        aria-label={t('ask.yourQuestion')}
        disabled
        placeholder={t('ask.readOnly')}
      />
      <p>
        {t('ask.onlyCreator', {
          name: creatorName ?? t('ask.theCreator'),
        })}
      </p>
      <Button onClick={onFollowUpNew}>{t('ask.followUpNew')}</Button>
    </div>
  );
}
