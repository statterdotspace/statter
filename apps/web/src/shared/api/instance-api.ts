import type { InstanceConfig } from '@/entities/instance';
import type { PendingVerification } from '@/entities/pending-verification';
import { ENV_CONFIG } from '@/shared/config';
import { axiosDefault, axiosWithToken } from './api-client';

const CLOUD_INSTANCE_CONFIG: InstanceConfig = {
  deploymentMode: 'cloud',
  edition: 'cloud',
  oauthProviders: { google: true, github: true, gitlab: true },
  statusPageBaseUrl: null,
  registrationOpen: true,
  needsBootstrap: false,
  mailConfigured: true,
  uploadsEnabled: true,
  features: {},
};

const SERVER_CONFIG_REVALIDATE_SECONDS = 30;
const SERVER_CONFIG_TIMEOUT_MS = 2000;

const instanceApi = {
  async getConfig(): Promise<InstanceConfig> {
    const response = await axiosDefault.get<InstanceConfig>('/config');
    return response.data;
  },

  async getPendingVerifications(): Promise<PendingVerification[]> {
    const response = await axiosWithToken.get<PendingVerification[]>(
      '/instance/pending-verifications'
    );
    return response.data;
  },

  /**
   * Server-side read for pages that need the dynamic fields up front. Never throws: any failure
   * (or a slow API) yields the fallback defaults. The deployment mode is not read from here.
   * Next only stores 200 responses in the fetch cache, so a failed call is not cached.
   */
  async getConfigOnServer(): Promise<InstanceConfig> {
    try {
      const response = await fetch(`${ENV_CONFIG.SERVER_API_URL}/config`, {
        next: { revalidate: SERVER_CONFIG_REVALIDATE_SECONDS },
        signal: AbortSignal.timeout(SERVER_CONFIG_TIMEOUT_MS),
      });
      if (!response.ok) return CLOUD_INSTANCE_CONFIG;

      return (await response.json()) as InstanceConfig;
    } catch {
      return CLOUD_INSTANCE_CONFIG;
    }
  },
};

export { instanceApi, CLOUD_INSTANCE_CONFIG };
