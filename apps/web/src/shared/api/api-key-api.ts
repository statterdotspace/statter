import type {
  ApiKey,
  ApiKeyCapabilities,
  CreateApiKeyPayload,
  CreatedApiKey,
  UpdateApiKeyPayload,
} from '@/entities/api-key';
import { apiClient } from './api-client';
import type { SuccessResponse } from './types';

const apiKeyApi = {
  async list(): Promise<ApiKey[]> {
    const response = await apiClient.get<ApiKey[]>('/api-keys');
    return response.data;
  },

  async capabilities(): Promise<ApiKeyCapabilities> {
    const response = await apiClient.get<ApiKeyCapabilities>('/api-keys/capabilities');
    return response.data;
  },

  /** The response carries the plaintext token — it is never retrievable again. */
  async create(payload: CreateApiKeyPayload): Promise<CreatedApiKey> {
    const response = await apiClient.post<CreatedApiKey>('/api-keys', payload);
    return response.data;
  },

  async update(id: string, payload: UpdateApiKeyPayload): Promise<ApiKey> {
    const response = await apiClient.patch<ApiKey>(`/api-keys/${id}`, payload);
    return response.data;
  },

  async revoke(id: string): Promise<ApiKey> {
    const response = await apiClient.post<ApiKey>(`/api-keys/${id}/revoke`);
    return response.data;
  },

  async remove(id: string): Promise<SuccessResponse> {
    const response = await apiClient.delete<SuccessResponse>(`/api-keys/${id}`);
    return response.data;
  },
};

export { apiKeyApi };
