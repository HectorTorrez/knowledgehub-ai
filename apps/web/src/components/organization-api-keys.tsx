import { ApiKeyManager } from '~/components/api-key-manager';
import { apiKeysApi } from '~/lib/api/api-keys';
import { queryKeys } from '~/lib/api/query-keys';
import { useT } from '~/lib/i18n/hooks';

export function OrganizationApiKeys({
  organizationId,
}: Readonly<{ organizationId: string }>) {
  const t = useT();
  return (
    <ApiKeyManager
      title={t('apiKeys.title')}
      description={t('apiKeys.description')}
      emptyText={t('apiKeys.empty')}
      revokeDescription={(name) => t('apiKeys.revokeDescription', { name })}
      queryKey={queryKeys.organizations.apiKeys(organizationId)}
      list={(query) => apiKeysApi.list(organizationId, query)}
      create={(input) => apiKeysApi.create(organizationId, input)}
      revoke={(apiKeyId) => apiKeysApi.revoke(organizationId, apiKeyId)}
    />
  );
}
