import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { AppShell } from '~/components/app-shell';
import { AppShellPending } from '~/components/route-states';
import { sessionQuery } from '~/lib/auth/session';

export const Route = createFileRoute('/_authenticated')({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const cached = context.queryClient.getQueryData(sessionQuery.queryKey);
    if (cached?.status === 'authenticated') {
      void context.queryClient.prefetchQuery(sessionQuery);
      return { user: cached.user };
    }

    const state = await context.queryClient.fetchQuery(sessionQuery);

    if (state.status !== 'authenticated') {
      throw redirect({
        to: '/login',
        search: { redirect: location.href },
      });
    }

    return { user: state.user };
  },
  head: () => ({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] }),
  pendingComponent: AppShellPending,
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
