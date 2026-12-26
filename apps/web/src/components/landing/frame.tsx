import type { ReactNode } from 'react';
import { cn } from '~/lib/utils';

export const primaryAction =
  'bg-foreground text-background shadow-none hover:bg-brand hover:text-brand-foreground';

export const secondaryAction =
  'border-foreground/25 bg-transparent shadow-none hover:border-foreground hover:bg-transparent';

export function LandingSection({
  id,
  className,
  children,
}: Readonly<{
  id?: string;
  className?: string;
  children: ReactNode;
}>) {
  return (
    <section id={id} className={cn('scroll-mt-16 border-t', className)}>
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
        {children}
      </div>
    </section>
  );
}
