import type {
  CreateOrganizationApiKeyRequest,
  CreateOrganizationApiKeyResponse,
  CreateUserApiKeyRequest,
  CreateUserApiKeyResponse,
  ListPageQuery,
  OrganizationApiKeyListResponse,
  UserApiKeyListResponse,
} from '@knowledgehub/shared-types';
import { apiFetch } from './client';
import { listPageQuery } from './list-page';

function path(organizationId: string) {
  return `/organizations/${organizationId}/api-keys`;
}

export const apiKeysApi = {
  list(
    organizationId: string,
    query: ListPageQuery = {},
  ): Promise<OrganizationApiKeyListResponse> {
    return apiFetch(`${path(organizationId)}${listPageQuery(query)}`, {
      authRecovery: true,
    });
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

const USER_API_KEYS_PATH = '/auth/api-keys';

export const userApiKeysApi = {
  list(query: ListPageQuery = {}): Promise<UserApiKeyListResponse> {
    return apiFetch(`${USER_API_KEYS_PATH}${listPageQuery(query)}`, {
      authRecovery: true,
    });
  },
  create(input: CreateUserApiKeyRequest): Promise<CreateUserApiKeyResponse> {
    return apiFetch(USER_API_KEYS_PATH, {
      method: 'POST',
      body: input,
      authRecovery: true,
    });
  },
  revoke(apiKeyId: string): Promise<void> {
    return apiFetch(`${USER_API_KEYS_PATH}/${apiKeyId}`, {
      method: 'DELETE',
      authRecovery: true,
    });
  },
};
