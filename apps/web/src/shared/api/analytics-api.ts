import type {
  AnalyticsBreakdownResponse,
  AnalyticsTimeseriesResponse,
  IncidentKpiResponse,
  SloSummaryResponse,
} from '@/entities/analytics';
import { apiClient } from './api-client';

interface AnalyticsQuery {
  from?: string;
  to?: string;
  tagId?: string;
  monitorId?: string;
  domain?: string;
}

const analyticsApi = {
  async slo(query: AnalyticsQuery & { limit?: number } = {}): Promise<SloSummaryResponse> {
    const response = await apiClient.get<SloSummaryResponse>('/analytics/slo', {
      params: query,
    });
    return response.data;
  },

  async incidents(query: AnalyticsQuery = {}): Promise<IncidentKpiResponse> {
    const response = await apiClient.get<IncidentKpiResponse>('/analytics/incidents', {
      params: query,
    });
    return response.data;
  },

  async timeseries(query: AnalyticsQuery = {}): Promise<AnalyticsTimeseriesResponse> {
    const response = await apiClient.get<AnalyticsTimeseriesResponse>('/analytics/timeseries', {
      params: query,
    });
    return response.data;
  },

  async breakdown(query: AnalyticsQuery = {}): Promise<AnalyticsBreakdownResponse> {
    const response = await apiClient.get<AnalyticsBreakdownResponse>('/analytics/breakdown', {
      params: query,
    });
    return response.data;
  },
  async slaReportCsv(query: AnalyticsQuery = {}): Promise<Blob> {
    const response = await apiClient.get<Blob>('/analytics/sla-report.csv', {
      params: query,
      responseType: 'blob',
    });

    return response.data;
  },
};

export { analyticsApi };
