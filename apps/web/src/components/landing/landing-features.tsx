import type { ReactNode } from 'react';
import { FileText, Folder, Search } from 'lucide-react';
import { LandingSection } from '~/components/landing/frame';
import { SectionHeading } from '~/components/landing/section-heading';
import { Progress } from '~/components/ui/progress';
import { useT } from '~/lib/i18n/hooks';

const FILE_FORMATS = [
  'PDF',
  'Word',
  'PowerPoint',
  'Excel',
  'HTML',
  'Markdown',
  'Text',
] as const;

const COLLECTIONS = ['sales', 'support', 'legal'] as const;

const UNANSWERED = ['question1', 'question2', 'question3'] as const;

const PEOPLE = [
  { email: 'dana@northwind.dev', role: 'OWNER' },
  { email: 'marco@northwind.dev', role: 'ADMIN' },
  { email: 'julia@northwind.dev', role: 'MEMBER' },
  { email: 'sam@northwind.dev', role: 'VIEWER' },
] as const;

const AUDIT_EVENTS = ['roleChanged', 'uploaded', 'invited'] as const;

function Feature({
  title,
  text,
  children,
}: Readonly<{ title: string; text: string; children: ReactNode }>) {
  return (
    <article className="flex flex-col gap-5">
      <div>
        <h3 className="text-lg font-semibold tracking-[-0.01em]">{title}</h3>
        <p className="mt-1 leading-relaxed text-muted-foreground">{text}</p>
      </div>
      <div className="flex-1 rounded-lg border bg-card px-4 py-1 text-sm">
        {children}
      </div>
    </article>
  );
}

function UploadExample() {
  const t = useT();
  return (
    <ul className="divide-y">
      {(['contract', 'handbook'] as const).map((file) => (
        <li key={file} className="flex items-center gap-3 py-3">
          <FileText className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate">
            {t(`landing.sample.files.${file}`)}
          </span>
        </li>
      ))}
      <li className="space-y-2 py-3">
        <div className="flex items-center gap-3">
          <FileText className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">
            {t('landing.sample.files.pricing')}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {t('landing.sample.processing')}
          </span>
        </div>
        <Progress
          value={75}
          className="h-1"
          aria-label={t('landing.sample.processing')}
        />
      </li>
    </ul>
  );
}

function SearchExample() {
  const t = useT();
  const results = [
    {
      text: t('landing.features.search.result1'),
      file: t('landing.sample.files.contract'),
      page: 4,
    },
    {
      text: t('landing.features.search.result2'),
      file: t('landing.sample.files.handbook'),
      page: 18,
    },
  ];
  return (
    <>
      <p className="flex items-center gap-3 border-b py-3">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        {t('landing.features.search.query')}
      </p>
      <ul>
        {results.map((result) => (
          <li key={result.file} className="py-3">
            <p>{result.text}</p>
            <p className="mt-1 flex justify-between gap-3 text-xs text-muted-foreground">
              <span className="truncate">{result.file}</span>
              <span className="shrink-0">
                {t('landing.sample.pageOf', { page: result.page })}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

function CollectionsExample() {
  const t = useT();
  return (
    <ul className="divide-y">
      {COLLECTIONS.map((key) => (
        <li key={key} className="flex items-center gap-3 py-3">
          <Folder className="size-4 shrink-0 text-muted-foreground" />
          {t(`landing.features.collections.${key}`)}
        </li>
      ))}
    </ul>
  );
}

function InsightsExample() {
  const t = useT();
  return (
    <ul className="divide-y">
      {UNANSWERED.map((key) => (
        <li key={key} className="py-3">
          {t(`landing.features.insights.${key}`)}
        </li>
      ))}
    </ul>
  );
}

function RolesExample() {
  const t = useT();
  return (
    <ul className="divide-y">
      {PEOPLE.map(({ email, role }) => (
        <li key={email} className="flex justify-between gap-3 py-3">
          <span className="min-w-0 truncate">{email}</span>
          <span className="shrink-0 text-muted-foreground">
            {t(`roles.${role}`)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function AuditExample() {
  const t = useT();
  return (
    <ol className="divide-y">
      {AUDIT_EVENTS.map((event) => (
        <li key={event} className="flex justify-between gap-3 py-3">
          <span className="min-w-0">{t(`security.audit.events.${event}`)}</span>
          <time className="shrink-0 text-muted-foreground tabular-nums">
            {t(`security.audit.times.${event}`)}
          </time>
        </li>
      ))}
    </ol>
  );
}

const FEATURES = [
  { key: 'upload', Example: UploadExample },
  { key: 'search', Example: SearchExample },
  { key: 'collections', Example: CollectionsExample },
  { key: 'insights', Example: InsightsExample },
  { key: 'roles', Example: RolesExample },
  { key: 'audit', Example: AuditExample },
] as const;

export function LandingFeatures() {
  const t = useT();
  return (
    <LandingSection id="features">
      <SectionHeading title={t('landing.features.title')} />
      <div className="mt-12 grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ key, Example }) => (
          <Feature
            key={key}
            title={t(`landing.features.${key}.title`)}
            text={t(`landing.features.${key}.text`)}
          >
            <Example />
          </Feature>
        ))}
      </div>
      <div className="mt-16 flex flex-wrap items-baseline gap-x-8 gap-y-3 border-t pt-8">
        <h3 className="font-semibold">{t('landing.formats.title')}</h3>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground">
          {FILE_FORMATS.map((format) => (
            <li key={format}>{format}</li>
          ))}
        </ul>
        <p className="text-muted-foreground">{t('landing.formats.limit')}</p>
      </div>
    </LandingSection>
  );
}
