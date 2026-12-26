import type { ReactNode } from 'react';
import { Brand } from '~/components/brand';
import { LanguageSwitcher } from '~/components/language-switcher';
import { useT } from '~/lib/i18n/hooks';

export function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  const t = useT();

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12 pb-[max(3rem,env(safe-area-inset-bottom))] lg:grid lg:grid-cols-2 lg:items-stretch lg:p-0">
      <div className="hidden flex-col justify-between bg-brand p-10 text-brand-foreground lg:flex lg:min-h-dvh">
        <Brand inverted />
        <h1 className="text-4xl font-semibold tracking-tight">
          {t('auth.layout.title')}
        </h1>
      </div>
      <div className="flex w-full items-center justify-center lg:px-4 lg:py-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex justify-end">
            <LanguageSwitcher />
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
