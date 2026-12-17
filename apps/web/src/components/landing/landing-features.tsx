import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Check, FileText, Folder, RotateCw, Search } from 'lucide-react';
import { FrameSection } from '~/components/landing/frame';
import { SectionHeading } from '~/components/landing/section-heading';
import {
  useCountUp,
  useInView,
  usePrefersReducedMotion,
} from '~/hooks/use-in-view';
import { useT } from '~/lib/i18n/hooks';
import { cn } from '~/lib/utils';

const FILE_FORMATS = [
  { label: 'PDF', extension: '.pdf' },
  { label: 'Word', extension: '.docx' },
  { label: 'PowerPoint', extension: '.pptx' },
  { label: 'Excel', extension: '.xlsx' },
  { label: 'HTML', extension: '.html' },
  { label: 'Markdown', extension: '.md' },
  { label: 'Text', extension: '.txt' },
] as const;

const UPLOAD_STEPS = ['uploaded', 'extracting', 'indexing', 'ready'] as const;

const ROLES = ['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'] as const;

const AUDIT_EVENTS = ['roleChanged', 'uploaded', 'invited'] as const;

function FeatureCard({
  index,
  title,
  text,
  className,
  children,
}: Readonly<{
  index: string;
  title: string;
  text: string;
  className?: string;
  children: ReactNode;
}>) {
  return (
    <article
      className={cn(
        'group flex flex-col border-r border-b transition-colors duration-300 hover:bg-card',
        className,
      )}
    >
      <div className="px-5 pt-7 sm:px-8 lg:px-10 lg:pt-9">
        <p className="mb-2 font-geist-mono text-xs font-semibold tracking-[0.06em] text-brand">
          {index}
        </p>
        <h3 className="text-xl font-semibold tracking-[-0.02em]">{title}</h3>
        <p className="mt-2 max-w-md text-[0.95rem] leading-relaxed text-muted-foreground">
          {text}
        </p>
      </div>
      <div className="mt-8 flex-1 px-5 pb-7 sm:px-8 lg:px-10 lg:pb-9">
        {children}
      </div>
    </article>
  );
}

function UploadVisual() {
  const t = useT();
  const [ref, inView] = useInView<HTMLDivElement>();
  const [runKey, setRunKey] = useState(0);
  return (
    <div ref={ref} className="rounded-lg border bg-background p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-8 shrink-0 items-end justify-center border bg-muted pb-1 font-geist-mono text-[0.55rem] font-semibold">
          PDF
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            {t('landing.sample.files.contract')}
          </p>
          <p className="text-xs text-muted-foreground">1.1 MB</p>
        </div>
        <button
          type="button"
          onClick={() => setRunKey((value) => value + 1)}
          aria-label="Replay upload steps"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-brand"
        >
          <RotateCw className="size-3.5" />
        </button>
      </div>
      <ol key={runKey} className="mt-4 grid grid-cols-4 gap-2">
        {UPLOAD_STEPS.map((step, index) => (
          <li key={step}>
            <span className="block h-0.5 overflow-hidden bg-border">
              {index < 3 && (
                <span
                  className={cn('block h-full bg-brand', inView && 'kh-grow')}
                  style={{ animationDelay: `${index * 450}ms` }}
                />
              )}
            </span>
            <span
              style={{ animationDelay: `${index * 450 + 250}ms` }}
              className={cn(
                'mt-2 flex items-center gap-1 text-[0.7rem] leading-tight',
                inView && 'kh-fade',
                index < 3 ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {index < 2 && <Check className="size-3 shrink-0 text-brand" />}
              {index === 2 && (
                <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-brand" />
              )}
              {t(`landing.features.upload.steps.${step}`)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SearchVisual() {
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
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className="space-y-2">
      <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm">
        <Search className="size-4 text-muted-foreground" />
        <span className={cn(inView && 'kh-type')}>
          {t('landing.features.search.query')}
        </span>
        <span className="kh-caret -ml-1.5 h-4 w-px bg-foreground" />
      </div>
      {results.map((result, index) => (
        <div
          key={result.file}
          style={{ animationDelay: `${1000 + index * 140}ms` }}
          className={cn(
            'rounded-lg border bg-background px-3 py-2.5',
            inView && 'kh-rise',
          )}
        >
          <p className="text-[0.8rem] leading-snug">{result.text}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-[0.7rem] text-muted-foreground">
            <FileText className="size-3" />
            <span className="truncate">{result.file}</span>
            <span aria-hidden="true">·</span>
            {t('landing.sample.pageOf', { page: result.page })}
          </p>
        </div>
      ))}
    </div>
  );
}

function CollectionsVisual() {
  const t = useT();
  const collections = [
    { key: 'sales', count: 12 },
    { key: 'support', count: 31 },
    { key: 'legal', count: 7 },
  ] as const;
  const [selected, setSelected] =
    useState<(typeof collections)[number]['key']>('sales');
  return (
    <ul className="space-y-1.5 text-sm">
      {collections.map(({ key, count }) => {
        const active = selected === key;
        return (
          <li key={key}>
            <button
              type="button"
              onClick={() => setSelected(key)}
              aria-pressed={active}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all duration-200',
                active
                  ? 'translate-x-1 border-brand bg-brand/8'
                  : 'bg-background hover:border-brand/50',
              )}
            >
              <Folder className="size-4 text-brand" />
              <span className="flex-1 font-medium">
                {t(`landing.features.collections.${key}`)}
              </span>
              <span
                className={cn(
                  'font-geist-mono text-xs tabular-nums',
                  active ? 'font-semibold text-brand' : 'text-muted-foreground',
                )}
              >
                {t('landing.features.collections.documents', { count })}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function InsightsStatRow({
  label,
  target,
  width,
  delayMs,
  active,
}: Readonly<{
  label: string;
  target: number;
  width: number;
  delayMs: number;
  active: boolean;
}>) {
  const count = useCountUp(target, active);
  return (
    <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-geist-mono font-semibold tabular-nums">{count}</dd>
      <dd
        className="col-span-2 mt-1.5 block h-0.5 bg-border"
        aria-hidden="true"
      >
        <span
          className={cn('block h-full bg-brand', active && 'kh-grow')}
          style={{
            width: `${width}%`,
            animationDelay: `${delayMs}ms`,
          }}
        />
      </dd>
    </div>
  );
}

function InsightsVisual() {
  const t = useT();
  const stats = [
    { key: 'asked', value: 248, width: 100 },
    { key: 'helpful', value: 191, width: 77 },
    { key: 'unanswered', value: 9, width: 4 },
  ] as const;
  const [ref, inView] = useInView<HTMLDListElement>();
  return (
    <dl
      ref={ref}
      className="space-y-3 rounded-lg border bg-background p-4 text-sm"
    >
      {stats.map((stat, index) => (
        <InsightsStatRow
          key={stat.key}
          label={t(`landing.features.insights.${stat.key}`)}
          target={stat.value}
          width={stat.width}
          delayMs={index * 140}
          active={inView}
        />
      ))}
    </dl>
  );
}

function RolesVisual() {
  const t = useT();
  const people = ['DO', 'MR', 'JL', 'SK'] as const;
  const [assigned, setAssigned] = useState<readonly (typeof ROLES)[number][]>(
    () => [...ROLES],
  );

  function cycleRole(index: number) {
    setAssigned((current) =>
      current.map((role, itemIndex) => {
        if (itemIndex !== index) return role;
        const nextIndex = (ROLES.indexOf(role) + 1) % ROLES.length;
        return ROLES[nextIndex] ?? role;
      }),
    );
  }

  return (
    <ul className="space-y-1.5 text-sm">
      {people.map((initials, index) => {
        const role = assigned[index] ?? ROLES[index];
        return (
          <li key={initials}>
            <button
              type="button"
              onClick={() => cycleRole(index)}
              className="group/row flex w-full items-center gap-2.5 rounded-lg border bg-background px-3 py-2 text-left transition-[transform,border-color,background-color,color] duration-200 hover:translate-x-0.5 hover:border-brand/60"
            >
              <span className="flex size-6 items-center justify-center border bg-muted font-geist-mono text-[0.62rem] font-semibold">
                {initials}
              </span>
              <span className="flex-1 text-muted-foreground">
                {initials.toLowerCase()}@northwind.dev
              </span>
              <span className="rounded-md border px-1.5 py-0.5 font-geist-mono text-[0.7rem] font-medium transition-colors group-hover/row:border-brand group-hover/row:bg-brand group-hover/row:text-brand-foreground">
                {t(`roles.${role}`)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function AuditVisual() {
  const t = useT();
  const reducedMotion = usePrefersReducedMotion();
  const [ref, inView] = useInView<HTMLOListElement>();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!inView || reducedMotion) return;
    const timer = window.setInterval(() => {
      setTick((value) => value + 1);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [inView, reducedMotion]);

  const ordered = AUDIT_EVENTS.map(
    (_, offset) =>
      AUDIT_EVENTS[
        (offset - (tick % AUDIT_EVENTS.length) + AUDIT_EVENTS.length) %
          AUDIT_EVENTS.length
      ] ?? AUDIT_EVENTS[0],
  );

  return (
    <ol ref={ref} className="divide-y rounded-lg border bg-background text-sm">
      {ordered.map((event, index) => (
        <li
          key={`${event}-${index === 0 ? tick : 'rest'}`}
          style={
            tick === 0 ? { animationDelay: `${index * 160}ms` } : undefined
          }
          className={cn(
            'flex items-center gap-3 px-3 py-2.5',
            tick === 0 && inView && 'kh-rise',
            tick > 0 && index === 0 && 'kh-audit-in',
          )}
        >
          <span
            className={cn(
              'size-1.5 shrink-0 rounded-full bg-brand',
              index === 0 && 'animate-pulse',
            )}
          />
          <span className="min-w-0 flex-1 truncate">
            {t(`security.audit.events.${event}`)}
          </span>
          <time className="shrink-0 font-geist-mono text-xs text-muted-foreground tabular-nums">
            {t(`security.audit.times.${event}`)}
          </time>
        </li>
      ))}
    </ol>
  );
}

export function LandingFormats() {
  const t = useT();
  return (
    <FrameSection>
      <div className="overflow-hidden">
        <div className="-mr-px -mb-px grid grid-cols-2 md:grid-cols-6">
          <div className="col-span-2 flex flex-col justify-between gap-3 border-r border-b px-5 py-6 sm:px-8 lg:px-10">
            <p className="text-sm font-medium">{t('landing.formats.title')}</p>
            <p className="text-sm text-muted-foreground">
              {t('landing.formats.limit')}
            </p>
          </div>
          {FILE_FORMATS.map((format) => (
            <div
              key={format.label}
              className="flex items-end justify-between gap-2 border-r border-b px-5 py-6 sm:px-6"
            >
              <span className="text-2xl font-semibold tracking-[-0.03em]">
                {format.label}
              </span>
              <span className="font-geist-mono text-xs text-muted-foreground">
                {format.extension}
              </span>
            </div>
          ))}
        </div>
      </div>
    </FrameSection>
  );
}

export function LandingFeatures() {
  const t = useT();
  return (
    <FrameSection id="features">
      <div className="px-5 pt-20 pb-14 sm:px-8 lg:px-10 lg:pt-28 lg:pb-16">
        <SectionHeading
          index="01"
          align="start"
          title={t('landing.features.title')}
          description={t('landing.features.description')}
        />
      </div>
      <div className="overflow-hidden border-t">
        <div className="-mr-px -mb-px grid md:grid-cols-2 lg:grid-cols-3">
          <FeatureCard
            index="01"
            className="md:col-span-2"
            title={t('landing.features.upload.title')}
            text={t('landing.features.upload.text')}
          >
            <UploadVisual />
          </FeatureCard>
          <FeatureCard
            index="02"
            className="lg:row-span-2"
            title={t('landing.features.search.title')}
            text={t('landing.features.search.text')}
          >
            <SearchVisual />
          </FeatureCard>
          <FeatureCard
            index="03"
            title={t('landing.features.collections.title')}
            text={t('landing.features.collections.text')}
          >
            <CollectionsVisual />
          </FeatureCard>
          <FeatureCard
            index="04"
            title={t('landing.features.insights.title')}
            text={t('landing.features.insights.text')}
          >
            <InsightsVisual />
          </FeatureCard>
          <FeatureCard
            index="05"
            title={t('landing.features.roles.title')}
            text={t('landing.features.roles.text')}
          >
            <RolesVisual />
          </FeatureCard>
          <FeatureCard
            index="06"
            className="md:col-span-2"
            title={t('landing.features.audit.title')}
            text={t('landing.features.audit.text')}
          >
            <AuditVisual />
          </FeatureCard>
        </div>
      </div>
    </FrameSection>
  );
}
