import { QueryClient } from '@tanstack/react-query';
import { createRouter } from '@tanstack/react-router';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';
import { DefaultCatchBoundary } from '~/components/DefaultCatchBoundary';
import { NotFound } from '~/components/NotFound';
import { RoutePending } from '~/components/route-states';
import { createUnauthorizedHandler } from '~/lib/auth/session';
import { initializeSentry } from '~/lib/sentry';
import { routeTree } from './routeTree.gen';

/**
 * TanStack Start calls `getRouter` once per server request, so creating the
 * QueryClient here — rather than at module scope — keeps the query cache
 * isolated between requests during SSR.
 */
export function getRouter() {
  initializeSentry(import.meta.env.VITE_SENTRY_DSN);
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
      },
    },
  });

  const onUnauthorized = createUnauthorizedHandler(queryClient);
  queryClient.getQueryCache().config.onError = onUnauthorized;
  queryClient.getMutationCache().config.onError = onUnauthorized;

  const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 30_000,
    defaultPendingComponent: RoutePending,
    defaultErrorComponent: DefaultCatchBoundary,
    defaultNotFoundComponent: () => <NotFound />,
    scrollRestoration: true,
  });

  setupRouterSsrQueryIntegration({ router, queryClient });

  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
