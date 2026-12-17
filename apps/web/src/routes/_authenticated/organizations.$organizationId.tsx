import { createFileRoute, Outlet } from '@tanstack/react-router';
import { DocumentNotificationsProvider } from '~/hooks/use-document-notifications';
import { organizationsApi } from '~/lib/api/organizations';
import { queryKeys } from '~/lib/api/query-keys';

export const Route = createFileRoute(
  '/_authenticated/organizations/$organizationId',
)({
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery({
      queryKey: queryKeys.organizations.detail(params.organizationId),
      queryFn: () => organizationsApi.detail(params.organizationId),
    });
  },
  component: OrganizationLayout,
});

function OrganizationLayout() {
  const { organizationId } = Route.useParams();
  return (
    <DocumentNotificationsProvider
      key={organizationId}
      organizationId={organizationId}
    >
      <Outlet />
    </DocumentNotificationsProvider>
  );
}
