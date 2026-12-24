export interface OrganizationApiKeyAuthContext {
  kind: 'organization';
  apiKeyId: string;
  organizationId: string;
  createdById: string | null;
  keyPrefix: string;
}

export interface UserApiKeyAuthContext {
  kind: 'user';
  apiKeyId: string;
  userId: string;
  keyPrefix: string;
}

export type ApiKeyAuthContext =
  | OrganizationApiKeyAuthContext
  | UserApiKeyAuthContext;
