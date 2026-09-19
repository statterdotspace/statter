import type {
  Check,
  CheckHistoryQuery,
  CheckListQuery,
  MonitorStats,
  RequestWaterfall,
} from '@/entities';
import type { PaginatedResponse } from './types';
import { apiClient } from './api-client';

const checkApi = {
  async list(monitorId: string, query: CheckListQuery = {}): Promise<PaginatedResponse<Check>> {
    const response = await apiClient.get<PaginatedResponse<Check>>(
      `/monitors/${monitorId}/checks`,
      { params: query }
    );
    return response.data;
  },

  async latest(monitorId: string): Promise<Check | null> {
    const response = await apiClient.get<Check | null>(`/monitors/${monitorId}/checks/latest`);
    return response.data;
  },

  async history(monitorId: string, query: CheckHistoryQuery = {}): Promise<Check[]> {
    const response = await apiClient.get<Check[]>(`/monitors/${monitorId}/checks/history`, {
      params: query,
    });
    return response.data;
  },

  async stats(monitorId: string, range: { from: Date; to: Date }): Promise<MonitorStats> {
    const response = await apiClient.get<MonitorStats>(`/monitors/${monitorId}/checks/stats`, {
      params: { from: range.from.toISOString(), to: range.to.toISOString() },
    });
    return response.data;
  },

  /** DNS, TCP, TLS, first byte and transfer, each with its own percentiles. */
  async waterfall(monitorId: string, range: { from: Date; to: Date }): Promise<RequestWaterfall> {
    const response = await apiClient.get<RequestWaterfall>(
      `/monitors/${monitorId}/checks/waterfall`,
      { params: { from: range.from.toISOString(), to: range.to.toISOString() } }
    );
    return response.data;
  },
};

export { checkApi };
