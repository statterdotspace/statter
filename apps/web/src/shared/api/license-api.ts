import type {
  ActivateLicensePayload,
  DeactivateLicensePayload,
  LicenseStatus,
} from '@/entities/license';
import type { SuccessResponse } from './types';
import { apiClient } from './api-client';

const licenseApi = {
  async getStatus(): Promise<LicenseStatus> {
    const response = await apiClient.get<LicenseStatus>('/license/status');
    return response.data;
  },

  async requestVerification(): Promise<SuccessResponse> {
    const response = await apiClient.post<SuccessResponse>('/license/verification');
    return response.data;
  },

  async activate(payload: ActivateLicensePayload): Promise<LicenseStatus> {
    const response = await apiClient.post<LicenseStatus>('/license/activate', payload);
    return response.data;
  },

  async validate(): Promise<LicenseStatus> {
    const response = await apiClient.post<LicenseStatus>('/license/validate');
    return response.data;
  },

  async deactivate(payload: DeactivateLicensePayload): Promise<LicenseStatus> {
    const response = await apiClient.post<LicenseStatus>('/license/deactivate', payload);
    return response.data;
  },
};

export { licenseApi };
