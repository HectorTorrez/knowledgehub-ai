import { FlaskConical } from 'lucide-react';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { useT } from '~/lib/i18n/hooks';

export function DemoAccountBanner() {
  const t = useT();

  return (
    <Alert className="mb-6">
      <FlaskConical />
      <AlertDescription>{t('demoBanner.message')}</AlertDescription>
    </Alert>
  );
}
