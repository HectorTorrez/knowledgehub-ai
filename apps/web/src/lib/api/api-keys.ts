import type {
  CreateOrganizationApiKeyRequest,
  CreateOrganizationApiKeyResponse,
  OrganizationApiKeyListResponse,
} from '@knowledgehub/shared-types';
import { apiFetch } from './client';

function path(organizationId: string) {
  return `/organizations/${organizationId}/api-keys`;
}

export const apiKeysApi = {
  list(organizationId: string): Promise<OrganizationApiKeyListResponse> {
    return apiFetch(path(organizationId), { authRecovery: true });
  },
  create(
    organizationId: string,
    input: CreateOrganizationApiKeyRequest,
  ): Promise<CreateOrganizationApiKeyResponse> {
    return apiFetch(path(organizationId), {
      method: 'POST',
      body: input,
      authRecovery: true,
    });
  },
  revoke(organizationId: string, apiKeyId: string): Promise<void> {
    return apiFetch(`${path(organizationId)}/${apiKeyId}`, {
      method: 'DELETE',
      authRecovery: true,
    });
  },
};
