import type { AnswerCitation } from '@knowledgehub/shared-types';
import { Link } from '@tanstack/react-router';
import { Check, ChevronDown, Copy, Layers, SearchX } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '~/components/ui/hover-card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '~/components/ui/collapsible';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { splitAnswerBlocks } from '~/lib/answer-blocks';
import { sourceId } from '~/lib/answer-source';
import { cn } from '~/lib/utils';

import { useT } from '~/lib/i18n/hooks';

export function AnswerBody({
  text,
  citations = [],
  sourceIdPrefix,
  onCitationSelect,
}: Readonly<{
  text: string;
  citations?: AnswerCitation[];
  sourceIdPrefix?: string;
  onCitationSelect?: (marker: number) => void;
}>) {
  const citationsByMarker = new Map(
    citations.map((item) => [item.marker, item]),
  );
  const inline = (value: string) => (
    <CitedText
      text={value}
      citationsByMarker={citationsByMarker}
      sourceIdPrefix={sourceIdPrefix}
      onCitationSelect={onCitationSelect}
    />
  );

  return (
    <div className="space-y-3 text-base leading-relaxed sm:text-sm">
      {splitAnswerBlocks(text).map((block, index) =>
        block.kind === 'text' ? (
          <p key={index} className="wrap-anywhere whitespace-pre-wrap">
            {inline(block.text)}
          </p>
        ) : (
          <Table key={index} className="text-sm">
            <TableHeader>
              <TableRow>
                {block.header.map((cell, column) => (
                  <TableHead
                    key={column}
                    className="min-w-32 whitespace-normal"
                  >
                    {inline(cell)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {block.rows.map((row, rowIndex) => (
                <TableRow key={rowIndex}>
                  {row.map((cell, column) => (
                    <TableCell
                      key={column}
                      className="min-w-32 align-top whitespace-normal wrap-break-word"
                    >
                      {inline(cell)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ),
      )}
    </div>
  );
}

function CitedText({
  text,
  citationsByMarker,
  sourceIdPrefix,
  onCitationSelect,
}: Readonly<{
  text: string;
  citationsByMarker: Map<number, AnswerCitation>;
  sourceIdPrefix?: string;
  onCitationSelect?: (marker: number) => void;
}>) {
  let offset = 0;

  return text.split(/(\[\d+\])/g).map((part) => {
    const match = /^\[(\d+)\]$/.exec(part);
    const marker = match ? Number(match[1]) : null;
    const key = marker === null ? `text-${offset}` : `cite-${marker}-${offset}`;
    offset += part.length;

    if (marker === null) {
      return <span key={key}>{part}</span>;
    }

    return (
      <CitationMarker
        key={key}
        marker={marker}
        citation={citationsByMarker.get(marker)}
        sourceIdPrefix={sourceIdPrefix}
        onSelect={onCitationSelect}
      />
    );
  });
}

export function CitationMarker({
  marker,
  citation,
  sourceIdPrefix,
  onSelect,
}: Readonly<{
  marker: number;
  citation?: AnswerCitation;
  sourceIdPrefix?: string;
  onSelect?: (marker: number) => void;
}>) {
  const link = (
    <CitationLink
      marker={marker}
      sourceIdPrefix={sourceIdPrefix}
      onMarkerSelect={onSelect}
    />
  );

  if (citation === undefined) {
    return link;
  }

  return (
    <HoverCard>
      <HoverCardTrigger asChild>{link}</HoverCardTrigger>
      <HoverCardContent side="top" className="space-y-2">
        <CitationPreview citation={citation} />
      </HoverCardContent>
    </HoverCard>
  );
}

function CitationPreview({ citation }: Readonly<{ citation: AnswerCitation }>) {
  const t = useT();

  return (
    <>
      <div className="flex items-center gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center rounded bg-brand/10 text-[11px] font-semibold text-brand">
          {citation.marker}
        </span>
        <p className="min-w-0 flex-1 truncate text-xs font-medium">
          {citation.documentTitle}
        </p>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {t('search.page', { page: citation.pageNumber })}
        </span>
      </div>
      <blockquote className="line-clamp-6 border-l-2 border-brand/40 pl-2.5 text-xs leading-relaxed text-muted-foreground">
        {citation.excerpt}
      </blockquote>
    </>
  );
}

function CitationLink({
  marker,
  sourceIdPrefix,
  onMarkerSelect,
  ...props
}: Readonly<
  {
    marker: number;
    sourceIdPrefix?: string;
    onMarkerSelect?: (marker: number) => void;
  } & Omit<ComponentProps<'a'>, 'href'>
>) {
  const t = useT();
  const href = `#${sourceId(sourceIdPrefix, marker)}`;

  return (
    <a
      {...props}
      href={href}
      aria-label={t('answer.goToSource', { marker })}
      onClick={(event) => {
        props.onClick?.(event);

        if (onMarkerSelect === undefined) {
          return;
        }

        event.preventDefault();
        onMarkerSelect(marker);
      }}
      className="relative mx-0.5 inline-flex h-4 min-w-4 translate-y-[-1px] items-center justify-center rounded-sm bg-brand/10 px-1 align-middle text-[10px] leading-none font-semibold text-brand transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none after:absolute after:-inset-2 after:content-[''] hover:bg-brand/20"
    >
      {marker}
    </a>
  );
}

export function CopyButton({ text }: Readonly<{ text: string }>) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      return;
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={copy}
      aria-label={copied ? t('answer.copied') : t('answer.copyAnswer')}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? t('answer.copied') : t('answer.copy')}
    </Button>
  );
}

export function InsufficientEvidence() {
  const t = useT();

  return (
    <Alert>
      <SearchX />
      <AlertTitle>{t('answer.notEnough')}</AlertTitle>
      <AlertDescription>{t('answer.notEnoughDescription')}</AlertDescription>
    </Alert>
  );
}

export function SourcesList({
  citations,
  organizationId,
  sourceIdPrefix,
}: Readonly<{
  citations: AnswerCitation[];
  organizationId?: string;
  sourceIdPrefix?: string;
}>) {
  const t = useT();

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">{t('answer.sources')}</h3>
      <ol className="space-y-3">
        {citations.map((citation) => (
          <li
            key={`${citation.marker}-${citation.documentId}-${citation.chunkIndex}`}
            id={sourceId(sourceIdPrefix, citation.marker)}
            className="scroll-mt-[calc(5rem+env(safe-area-inset-top))] rounded-lg border p-4"
          >
            <div className="flex items-center gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded bg-brand/10 text-[11px] font-semibold text-brand">
                {citation.marker}
              </span>
              {organizationId === undefined ? (
                <p className="min-w-0 flex-1 truncate text-sm font-medium">
                  {citation.documentTitle}
                </p>
              ) : (
                <Link
                  to="/organizations/$organizationId/documents/$documentId"
                  params={{
                    organizationId,
                    documentId: citation.documentId,
                  }}
                  search={{
                    page: citation.pageNumber,
                    quote: citation.excerpt,
                    generation: citation.documentGeneration,
                  }}
                  className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                  title={t('answer.openAt', {
                    title: citation.documentTitle,
                    page: citation.pageNumber,
                  })}
                >
                  {citation.documentTitle}
                </Link>
              )}
              <span className="shrink-0 text-xs text-muted-foreground">
                {t('search.page', { page: citation.pageNumber })}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {citation.excerpt}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function AnswerSources({
  citations,
  organizationId,
  sourceIdPrefix,
  open,
  onOpenChange,
}: Readonly<{
  citations: AnswerCitation[];
  organizationId?: string;
  sourceIdPrefix: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}>) {
  const t = useT();
  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      className="overflow-hidden rounded-xl border bg-card/60"
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-controls={`${sourceIdPrefix}-sources`}
          className="h-auto sm:h-auto w-full justify-between gap-2 rounded-none px-3 py-2.5 text-left font-normal whitespace-normal hover:bg-muted/50"
        >
          <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-muted-foreground">
            <Layers className="size-3.5 shrink-0" />
            <span>{t('answer.sources')}</span>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
              {citations.length}
            </span>
          </span>
          <ChevronDown
            className={cn(
              'size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-[var(--ease-out)]',
              open && 'rotate-180',
            )}
          />
        </Button>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <ol
          id={`${sourceIdPrefix}-sources`}
          className={cn(
            'grid gap-2 border-t p-2',
            citations.length > 1 && 'sm:grid-cols-2',
          )}
        >
          {citations.map((citation) => (
            <li
              key={`${citation.marker}-${citation.documentId}-${citation.chunkIndex}`}
              id={sourceId(sourceIdPrefix, citation.marker)}
              className="scroll-mt-4 rounded-lg border bg-background p-3"
            >
              <div className="flex items-center gap-2">
                <span className="flex size-5 shrink-0 items-center justify-center rounded bg-brand/10 text-[11px] font-semibold text-brand">
                  {citation.marker}
                </span>
                {organizationId === undefined ? (
                  <p className="min-w-0 flex-1 truncate text-xs font-medium">
                    {citation.documentTitle}
                  </p>
                ) : (
                  <Link
                    to="/organizations/$organizationId/documents/$documentId"
                    params={{
                      organizationId,
                      documentId: citation.documentId,
                    }}
                    search={{
                      page: citation.pageNumber,
                      quote: citation.excerpt,
                      generation: citation.documentGeneration,
                    }}
                    className="min-w-0 flex-1 truncate text-xs font-medium hover:underline"
                    title={t('answer.openAt', {
                      title: citation.documentTitle,
                      page: citation.pageNumber,
                    })}
                  >
                    {citation.documentTitle}
                  </Link>
                )}
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {t('search.page', { page: citation.pageNumber })}
                </span>
              </div>
              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                {citation.excerpt}
              </p>
            </li>
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function PartialAnswerNotice({
  missing,
}: Readonly<{ missing: string[] }>) {
  const t = useT();

  return (
    <Alert aria-label={t('answer.missingInfo')}>
      <AlertTitle>{t('answer.partialTitle')}</AlertTitle>
      <AlertDescription>
        <ul className="list-disc pl-5">
          {missing.map((item, index) => (
            <li key={`${index}-${item}`}>{item}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
