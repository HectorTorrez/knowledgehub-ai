import { Link, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { primaryAction, secondaryAction } from '~/components/landing/frame';
import { ProductWindow } from '~/components/landing/product-window';
import { Button } from '~/components/ui/button';
import { useLogin } from '~/hooks/use-auth';
import { useReportError } from '~/hooks/use-error-toast';
import { organizationsApi } from '~/lib/api/organizations';
import { DEMO_ACCOUNT } from '~/lib/demo-account';
import { useT } from '~/lib/i18n/hooks';

const DEMO_ORGANIZATION_NAME = 'Northwind Labs';

function useOpenDemo() {
  const login = useLogin();
  const router = useRouter();
  const reportError = useReportError();
  const [isOpening, setIsOpening] = useState(false);

  async function openDemo() {
    setIsOpening(true);
    try {
      await login.mutateAsync(DEMO_ACCOUNT);
      const { organizations } = await organizationsApi.list();
      const organization = organizations.find(
        (item) => item.name === DEMO_ORGANIZATION_NAME,
      );
      if (organization) {
        await router.navigate({
          to: '/organizations/$organizationId',
          params: { organizationId: organization.id },
        });
      } else {
        await router.navigate({ to: '/organizations' });
      }
    } catch (error) {
      reportError(error);
      setIsOpening(false);
    }
  }

  return { openDemo, isOpening };
}

export function LandingHero() {
  const t = useT();
  const { openDemo, isOpening } = useOpenDemo();
  const demoEnabled = import.meta.env.VITE_DEMO_ENABLED === 'true';

  return (
    <section className="mx-auto max-w-7xl px-5 pt-12 pb-16 sm:px-8 lg:px-10 lg:pt-16 lg:pb-24">
      <h1 className="text-4xl leading-[1.05] font-semibold tracking-[-0.04em] text-balance sm:text-5xl">
        <span className="block">{t('landing.hero.titleLead')}</span>
        <span className="block text-muted-foreground">
          {t('landing.hero.titleTail')}
        </span>
      </h1>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        {demoEnabled && (
          <Button
            size="lg"
            className={primaryAction}
            onClick={() => void openDemo()}
            disabled={isOpening}
          >
            {isOpening
              ? t('landing.hero.openingDemo')
              : t('landing.hero.tryDemo')}
          </Button>
        )}
        <Button
          asChild
          size="lg"
          variant={demoEnabled ? 'outline' : 'default'}
          className={demoEnabled ? secondaryAction : primaryAction}
        >
          <Link to="/register">{t('landing.hero.createFreeAccount')}</Link>
        </Button>
      </div>
      <div className="mt-12">
        <ProductWindow />
        <p className="mt-3 text-xs text-muted-foreground">
          {t('landing.hero.sampleNote')}
        </p>
      </div>
    </section>
  );
}
