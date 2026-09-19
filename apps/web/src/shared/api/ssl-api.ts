import type { SslSnapshot } from '@/entities/ssl';
import { apiClient } from './api-client';

const sslApi = {
  /** Days remaining across every certificate in the workspace, soonest first. */
  async watchlist(): Promise<SslSnapshot[]> {
    const response = await apiClient.get<SslSnapshot[]>('/ssl/watchlist');
    return response.data;
  },

  /** Null when the monitor has never been probed for TLS. */
  async getByMonitor(monitorId: string): Promise<SslSnapshot | null> {
    try {
      const response = await apiClient.get<SslSnapshot>(`/ssl/monitors/${monitorId}`);
      return response.data;
    } catch {
      return null;
    }
  },
};

export { sslApi };
