export type ApiKeyScope =
  | 'monitors:read'
  | 'monitors:write'
  | 'checks:read'
  | 'incidents:read'
  | 'incidents:write'
  | 'analytics:read'
  | 'status_pages:read'
  | 'status_pages:write'
  | 'notifications:read'
  | 'notifications:write'
  | 'heartbeats:write';

export type ApiKeyStatus = 'active' | 'expired' | 'revoked';

export interface ApiKey {
  id: string;
  workspaceId: string;
  name: string;
  prefix: string;
  last4: string;
  scopes: ApiKeyScope[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdById: string | null;
  status: ApiKeyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedApiKey extends ApiKey {
  token: string;
}

export interface ApiKeyCapabilities {
  maxKeys: number;
  maxExpiryDays: number;
  used: number;
}

export interface CreateApiKeyPayload {
  name: string;
  scopes: ApiKeyScope[];
  expiresInDays?: number;
}

export interface UpdateApiKeyPayload {
  name?: string;
  scopes?: ApiKeyScope[];
}
