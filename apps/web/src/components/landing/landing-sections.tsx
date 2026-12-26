import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { Brand } from '~/components/brand';
import {
  LandingSection,
  primaryAction,
  secondaryAction,
} from '~/components/landing/frame';
import { SectionHeading } from '~/components/landing/section-heading';
import { RequestCheckpoints } from '~/components/security/request-checkpoints';
import { Button } from '~/components/ui/button';
import { CONTACT_EMAIL_HREF } from '~/lib/contact';
import { useT } from '~/lib/i18n/hooks';
import { cn } from '~/lib/utils';

const howItWorksSteps = ['create', 'upload', 'ask'] as const;

const freePlanFeatures = [
  'citedAnswers',
  'documentSearch',
  'organizationWorkspace',
] as const;

const faqItems = ['formats', 'citations', 'access', 'model', 'price'] as const;

export function LandingHowItWorks() {
  const t = useT();
  return (
    <LandingSection id="how-it-works">
      <SectionHeading title={t('landing.howItWorks.title')} />
      <ol className="mt-12 grid gap-8 md:grid-cols-3">
        {howItWorksSteps.map((key, index) => (
          <li key={key}>
            <h3 className="text-lg font-semibold tracking-[-0.01em]">
              {index + 1}. {t(`landing.howItWorks.${key}Title`)}
            </h3>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              {t(`landing.howItWorks.${key}Text`)}
            </p>
          </li>
        ))}
      </ol>
    </LandingSection>
  );
}

export function LandingSecurity() {
  const t = useT();
  return (
    <LandingSection id="security">
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="space-y-8">
          <SectionHeading
            title={t('landing.isolation.title')}
            description={t('landing.isolation.text')}
          />
          <Button asChild variant="outline" className={secondaryAction}>
            <Link to="/security">{t('landing.isolation.learnMore')}</Link>
          </Button>
        </div>
        <RequestCheckpoints />
      </div>
    </LandingSection>
  );
}

export function LandingPricing() {
  const t = useT();
  return (
    <LandingSection id="pricing">
      <SectionHeading title={t('landing.pricing.title')} />
      <div className="mt-12 grid gap-10 md:grid-cols-2 md:gap-16">
        <article className="flex flex-col items-start gap-6">
          <div>
            <h3 className="text-lg font-semibold">
              {t('landing.pricing.plans.free')}
            </h3>
            <p className="mt-1 text-muted-foreground">
              {t('landing.pricing.summaries.free')}
            </p>
          </div>
          <p className="text-5xl font-semibold tracking-[-0.04em]">
            {t('landing.pricing.freePrice')}
          </p>
          <ul className="space-y-2">
            {freePlanFeatures.map((feature) => (
              <li key={feature} className="flex items-center gap-3">
                <Check className="size-4 shrink-0 text-muted-foreground" />
                {t(`landing.pricing.features.${feature}`)}
              </li>
            ))}
          </ul>
          <Button asChild size="lg" className={primaryAction}>
            <Link to="/register">{t('landing.pricing.getStarted')}</Link>
          </Button>
        </article>
        <article className="flex flex-col items-start gap-6">
          <div>
            <h3 className="text-lg font-semibold">
              {t('landing.pricing.plans.team')}
            </h3>
            <p className="mt-1 text-muted-foreground">
              {t('landing.pricing.waitlistText')}
            </p>
          </div>
          <Button
            asChild
            size="lg"
            variant="outline"
            className={secondaryAction}
          >
            <a href={CONTACT_EMAIL_HREF}>
              {t('landing.pricing.waitlistAction')}
            </a>
          </Button>
        </article>
      </div>
    </LandingSection>
  );
}

export function LandingFaq() {
  const t = useT();
  const [openItem, setOpenItem] = useState<(typeof faqItems)[number] | null>(
    faqItems[0],
  );
  return (
    <LandingSection id="faq">
      <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <SectionHeading title={t('landing.faq.title')} />
        <div className="divide-y">
          {faqItems.map((item) => {
            const isOpen = openItem === item;
            const panelId = `faq-panel-${item}`;
            return (
              <div key={item}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenItem(isOpen ? null : item)}
                  className="flex w-full items-center justify-between gap-6 py-5 text-left text-lg font-medium tracking-[-0.01em] transition-colors hover:text-brand focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>{t(`landing.faq.${item}.question`)}</span>
                  <Plus
                    className={cn(
                      'size-4 shrink-0 text-muted-foreground transition-transform duration-300',
                      isOpen && 'rotate-45',
                    )}
                  />
                </button>
                <div id={panelId} data-open={isOpen} className="kh-faq-panel">
                  <div className="overflow-hidden">
                    <p className="pb-5 leading-relaxed text-muted-foreground">
                      {t(`landing.faq.${item}.answer`)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </LandingSection>
  );
}

export function LandingCta() {
  const t = useT();
  return (
    <LandingSection className="bg-brand text-brand-foreground">
      <h2 className="text-3xl leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
        {t('landing.cta.title')}
      </h2>
      <Button
        asChild
        size="lg"
        className="mt-8 bg-brand-foreground text-brand shadow-none hover:bg-background hover:text-foreground"
      >
        <Link to="/register">{t('landing.cta.getStarted')}</Link>
      </Button>
    </LandingSection>
  );
}

export function LandingFooter() {
  const t = useT();
  const linkClass =
    'text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline';
  return (
    <footer className="border-t">
      <div className="mx-auto grid max-w-7xl items-start gap-10 px-5 py-14 sm:grid-cols-[2fr_1fr_1fr] sm:px-8 lg:px-10">
        <Brand />
        <nav aria-label={t('landing.footer.product')} className="space-y-3">
          <p className="text-sm font-semibold">{t('landing.footer.product')}</p>
          <ul className="space-y-2">
            <li>
              <a className={linkClass} href="/#features">
                {t('landing.nav.features')}
              </a>
            </li>
            <li>
              <a className={linkClass} href="/#how-it-works">
                {t('landing.nav.howItWorks')}
              </a>
            </li>
            <li>
              <a className={linkClass} href="/#pricing">
                {t('landing.nav.pricing')}
              </a>
            </li>
            <li>
              <a className={linkClass} href="/#faq">
                {t('landing.nav.faq')}
              </a>
            </li>
            <li>
              <Link className={linkClass} to="/security">
                {t('landing.footer.security')}
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label={t('landing.footer.account')} className="space-y-3">
          <p className="text-sm font-semibold">{t('landing.footer.account')}</p>
          <ul className="space-y-2">
            <li>
              <Link className={linkClass} to="/login">
                {t('landing.footer.logIn')}
              </Link>
            </li>
            <li>
              <Link className={linkClass} to="/register">
                {t('landing.footer.register')}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <p className="mx-auto max-w-7xl px-5 pb-8 text-xs text-muted-foreground sm:px-8 lg:px-10">
        {t('landing.footer.copyright', { year: new Date().getFullYear() })}
      </p>
    </footer>
  );
}
