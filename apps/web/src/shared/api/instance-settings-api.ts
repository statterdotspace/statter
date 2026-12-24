import type {
  InstanceSettings,
  OAuthProviderId,
  UpdateMailPayload,
  UpdateMailResponse,
  UpdateOAuthProviderPayload,
  UpdateRegistrationPayload,
} from '@/entities/instance-settings';
import type { SuccessResponse } from './types';
import { apiClient } from './api-client';

const instanceSettingsApi = {
  async get(): Promise<InstanceSettings> {
    const response = await apiClient.get<InstanceSettings>('/instance/settings');
    return response.data;
  },

  async updateMail(payload: UpdateMailPayload): Promise<UpdateMailResponse> {
    const response = await apiClient.patch<UpdateMailResponse>('/instance/settings/mail', payload);
    return response.data;
  },

  async sendTestMail(): Promise<SuccessResponse> {
    const response = await apiClient.post<SuccessResponse>('/instance/settings/mail/test');
    return response.data;
  },

  async updateOAuthProvider(
    provider: OAuthProviderId,
    payload: UpdateOAuthProviderPayload
  ): Promise<InstanceSettings> {
    const response = await apiClient.patch<InstanceSettings>(
      `/instance/settings/oauth/${provider}`,
      payload
    );
    return response.data;
  },

  async updateRegistration(payload: UpdateRegistrationPayload): Promise<InstanceSettings> {
    const response = await apiClient.patch<InstanceSettings>(
      '/instance/settings/registration',
      payload
    );
    return response.data;
  },
};

export { instanceSettingsApi };
