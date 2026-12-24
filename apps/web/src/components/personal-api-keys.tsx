import { ApiKeyManager } from '~/components/api-key-manager';
import { userApiKeysApi } from '~/lib/api/api-keys';
import { queryKeys } from '~/lib/api/query-keys';
import { useT } from '~/lib/i18n/hooks';

export function PersonalApiKeys() {
  const t = useT();
  return (
    <ApiKeyManager
      title={t('apiKeys.personalTitle')}
      description={t('apiKeys.personalDescription')}
      emptyText={t('apiKeys.personalEmpty')}
      revokeDescription={(name) =>
        t('apiKeys.personalRevokeDescription', { name })
      }
      queryKey={queryKeys.account.apiKeys()}
      list={(query) => userApiKeysApi.list(query)}
      create={(input) => userApiKeysApi.create(input)}
      revoke={(apiKeyId) => userApiKeysApi.revoke(apiKeyId)}
    />
  );
}
