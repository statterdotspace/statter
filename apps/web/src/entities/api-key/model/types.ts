/** Mirrors the API's `ApiKeyScope` enum — `<resource>:<action>` pairs. */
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

/** Why a key is or is not usable right now. Computed by the API. */
export type ApiKeyStatus = 'active' | 'expired' | 'revoked';

export interface ApiKey {
  id: string;
  workspaceId: string;
  name: string;
  /** Non-secret head of the token, e.g. `stt_ab12cd34`. */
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

/** The create response — the only one that carries the secret. */
export interface CreatedApiKey extends ApiKey {
  token: string;
}

export interface ApiKeyCapabilities {
  /** 0 means the current plan has no programmatic access at all. */
  maxKeys: number;
  maxExpiryDays: number;
  /** Active keys the workspace already has. */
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
