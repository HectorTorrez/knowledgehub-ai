/// <reference types="vite/client" />
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouter,
} from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { Suspense, lazy, useCallback, useEffect, type ReactNode } from 'react';
import { ToastProvider } from '~/components/ui/toast';
import { useTheme } from '~/hooks/use-theme';
import { type Locale } from '~/lib/i18n/locale';
import { getRequestLocale, writeLocaleCookie } from '~/lib/i18n/request-locale';
import { I18nProvider } from '~/lib/i18n/provider';
import { useLocale } from '~/lib/i18n/hooks';
import { createTranslator } from '~/lib/i18n/translate';
import { SITE_NAME, pageHead } from '~/lib/seo';
import { registerServiceWorker } from '~/lib/share-target';
import { themeBootstrapScript } from '~/lib/theme';
import geistLatinWoff2 from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url';
import appCss from '~/styles/app.css?url';

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
}>()({
  beforeLoad: () => ({ locale: getRequestLocale() }),
  head: ({ matches, match }) => {
    const pathname = matches[matches.length - 1]?.pathname;
    const t = createTranslator(match.context.locale);
    const page = pageHead({
      title: t('seo.defaultTitle'),
      description: t('seo.description'),
      path: pathname,
      imageAlt: t('seo.ogImageAlt'),
    });

    return {
      meta: [
        { charSet: 'utf-8' },
        {
          name: 'viewport',
          content:
            'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content',
        },
        {
          name: 'theme-color',
          media: '(prefers-color-scheme: light)',
          content: '#ffffff',
        },
        {
          name: 'theme-color',
          media: '(prefers-color-scheme: dark)',
          content: '#171717',
        },
        { name: 'application-name', content: SITE_NAME },
        { name: 'apple-mobile-web-app-title', content: SITE_NAME },
        { name: 'robots', content: 'index, follow' },
        ...page.meta,
      ],
      links: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        {
          rel: 'apple-touch-icon',
          sizes: '180x180',
          href: '/apple-touch-icon.png',
        },
        { rel: 'manifest', href: '/site.webmanifest' },
        ...page.links,
        {
          rel: 'preload',
          href: geistLatinWoff2,
          as: 'font',
          type: 'font/woff2',
          crossOrigin: 'anonymous',
        },
        { rel: 'stylesheet', href: appCss },
      ],
    };
  },
  component: RootComponent,
});

function RootComponent() {
  const { locale } = Route.useRouteContext();
  const router = useRouter();
  const handleLocaleChange = useCallback(
    (next: Locale) => {
      writeLocaleCookie(next);
      void router.invalidate();
    },
    [router],
  );

  useEffect(() => {
    registerServiceWorker();
  }, []);

  return (
    <I18nProvider initialLocale={locale} onLocaleChange={handleLocaleChange}>
      <RootDocument>
        <ThemeInitializer />
        <ToastProvider>
          <Outlet />
        </ToastProvider>
      </RootDocument>
    </I18nProvider>
  );
}

function ThemeInitializer() {
  useTheme();

  return null;
}

const SHOW_DEVTOOLS =
  import.meta.env.DEV && import.meta.env.VITE_DISABLE_DEVTOOLS !== 'true';

const Devtools = SHOW_DEVTOOLS
  ? lazy(async () => {
      const [{ TanStackRouterDevtools }, { ReactQueryDevtools }] =
        await Promise.all([
          import('@tanstack/react-router-devtools'),
          import('@tanstack/react-query-devtools'),
        ]);
      return {
        default: function AppDevtools() {
          return (
            <>
              <TanStackRouterDevtools position="bottom-right" />
              <ReactQueryDevtools buttonPosition="bottom-left" />
            </>
          );
        },
      };
    })
  : null;

const DataScenarioToggle = import.meta.env.DEV
  ? lazy(async () => ({
      default: (await import('~/dev/worst-case/data-toggle'))
        .DataScenarioToggle,
    }))
  : null;

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  const locale = useLocale();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
        <HeadContent />
      </head>
      <body>
        {children}
        {Devtools ? (
          <Suspense fallback={null}>
            <Devtools />
          </Suspense>
        ) : null}
        {DataScenarioToggle ? (
          <Suspense fallback={null}>
            <DataScenarioToggle />
          </Suspense>
        ) : null}
        <Scripts />
      </body>
    </html>
  );
}
