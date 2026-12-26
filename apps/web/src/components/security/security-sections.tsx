import { Check, Minus } from 'lucide-react';
import type { ReactNode } from 'react';
import { LandingSection, secondaryAction } from '~/components/landing/frame';
import { SectionHeading } from '~/components/landing/section-heading';
import { RequestCheckpoints } from '~/components/security/request-checkpoints';
import { Button } from '~/components/ui/button';
import { CONTACT_EMAIL_HREF } from '~/lib/contact';
import { useT } from '~/lib/i18n/hooks';
import { cn } from '~/lib/utils';

const ROLES = ['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'] as const;
type Role = (typeof ROLES)[number];

const roleRows: readonly {
  key:
    | 'view'
    | 'conversations'
    | 'write'
    | 'members'
    | 'organization'
    | 'owners';
  roles: readonly Role[];
}[] = [
  { key: 'view', roles: ROLES },
  { key: 'conversations', roles: ROLES },
  { key: 'write', roles: ['OWNER', 'ADMIN', 'MEMBER'] },
  { key: 'members', roles: ['OWNER', 'ADMIN'] },
  { key: 'organization', roles: ['OWNER', 'ADMIN'] },
  { key: 'owners', roles: ['OWNER'] },
];

const fileSteps = ['request', 'verify', 'process', 'download'] as const;

const accountPoints = [
  'passwords',
  'cookies',
  'csrf',
  'tokens',
  'rateLimits',
  'headers',
] as const;

const auditEvents = ['roleChanged', 'uploaded', 'invited', 'deleted'] as const;

const aiPoints = ['scoped', 'cited', 'private'] as const;

function SecuritySection({
  id,
  title,
  text,
  children,
}: Readonly<{
  id: string;
  title: string;
  text: string;
  children: ReactNode;
}>) {
  return (
    <LandingSection id={id}>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <SectionHeading title={title} description={text} />
        <div className="min-w-0">{children}</div>
      </div>
    </LandingSection>
  );
}

export function SecurityHero() {
  const t = useT();
  return (
    <section className="mx-auto max-w-7xl px-5 pt-12 pb-16 sm:px-8 lg:px-10 lg:pt-16">
      <h1 className="text-4xl leading-[1.05] font-semibold tracking-[-0.04em] text-balance sm:text-5xl">
        {t('security.title')}
      </h1>
      <p className="mt-5 text-lg leading-relaxed text-pretty text-muted-foreground">
        {t('security.description')}
      </p>
      <Button
        asChild
        size="lg"
        variant="outline"
        className={cn('mt-8', secondaryAction)}
      >
        <a href={CONTACT_EMAIL_HREF}>{t('security.reportAction')}</a>
      </Button>
    </section>
  );
}

export function SecurityIsolation() {
  const t = useT();
  return (
    <SecuritySection
      id="isolation"
      title={t('security.isolation.title')}
      text={t('security.isolation.text')}
    >
      <RequestCheckpoints />
    </SecuritySection>
  );
}

export function SecurityRoles() {
  const t = useT();
  return (
    <SecuritySection
      id="roles"
      title={t('security.roles.title')}
      text={t('security.roles.text')}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{t('security.roles.caption')}</caption>
          <thead>
            <tr className="border-b">
              <th
                scope="col"
                className="py-3 pr-4 text-left font-medium text-muted-foreground"
              >
                {t('security.roles.capability')}
              </th>
              {ROLES.map((role) => (
                <th
                  key={role}
                  scope="col"
                  className="w-14 px-1 py-3 text-center text-xs font-semibold sm:w-20 sm:px-2 sm:text-sm"
                >
                  {t(`roles.${role}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {roleRows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className="py-3.5 pr-4 text-left font-normal">
                  {t(`security.roles.rows.${row.key}`)}
                </th>
                {ROLES.map((role) => (
                  <td key={role} className="px-1 py-3.5 text-center sm:px-2">
                    {row.roles.includes(role) ? (
                      <span className="inline-flex size-6 items-center justify-center">
                        <Check className="size-4" aria-hidden="true" />
                        <span className="sr-only">
                          {t('security.roles.allowed')}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex size-6 items-center justify-center text-muted-foreground/60">
                        <Minus className="size-3.5" aria-hidden="true" />
                        <span className="sr-only">
                          {t('security.roles.notAllowed')}
                        </span>
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SecuritySection>
  );
}

export function SecurityFiles() {
  const t = useT();
  return (
    <SecuritySection
      id="files"
      title={t('security.files.title')}
      text={t('security.files.text')}
    >
      <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {fileSteps.map((key) => (
          <li key={key}>
            <h3 className="font-semibold">
              {t(`security.files.steps.${key}.title`)}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-pretty text-muted-foreground">
              {t(`security.files.steps.${key}.text`)}
            </p>
          </li>
        ))}
      </ol>
    </SecuritySection>
  );
}

export function SecurityAccounts() {
  const t = useT();
  return (
    <SecuritySection
      id="accounts"
      title={t('security.accounts.title')}
      text={t('security.accounts.text')}
    >
      <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {accountPoints.map((key) => (
          <li key={key}>
            <h3 className="font-semibold">
              {t(`security.accounts.points.${key}.title`)}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-pretty text-muted-foreground">
              {t(`security.accounts.points.${key}.text`)}
            </p>
          </li>
        ))}
      </ul>
    </SecuritySection>
  );
}

export function SecurityAudit() {
  const t = useT();
  return (
    <SecuritySection
      id="audit"
      title={t('security.audit.title')}
      text={t('security.audit.text')}
    >
      <ol aria-label={t('security.audit.label')} className="divide-y">
        {auditEvents.map((key) => (
          <li key={key} className="flex justify-between gap-4 py-3 first:pt-0">
            <span className="min-w-0">{t(`security.audit.events.${key}`)}</span>
            <time className="shrink-0 text-sm text-muted-foreground tabular-nums">
              {t(`security.audit.times.${key}`)}
            </time>
          </li>
        ))}
      </ol>
    </SecuritySection>
  );
}

export function SecurityAi() {
  const t = useT();
  return (
    <SecuritySection
      id="ai"
      title={t('security.ai.title')}
      text={t('security.ai.text')}
    >
      <ul className="divide-y">
        {aiPoints.map((key) => (
          <li key={key} className="py-3 first:pt-0">
            {t(`security.ai.points.${key}`)}
          </li>
        ))}
      </ul>
    </SecuritySection>
  );
}
