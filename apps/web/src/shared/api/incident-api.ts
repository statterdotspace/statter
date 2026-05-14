import type { Incident, IncidentListQuery } from '@/entities/incident';
import type { PaginatedResponse } from './types';
import { apiClient } from './api-client';
import { normalizePaginated } from './normalize-paginated';

const incidentApi = {
  async list(query: IncidentListQuery = {}): Promise<PaginatedResponse<Incident>> {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? 10;

    const response = await apiClient.get<PaginatedResponse<Incident> | Incident[]>('/incidents', {
      params: query,
    });

    return normalizePaginated(response.data, page, perPage);
  },

  async getById(monitorId: string, incidentId: string): Promise<Incident> {
    const response = await apiClient.get<Incident>(
      `/monitors/${monitorId}/incidents/${incidentId}`
    );
    return response.data;
  },
};

export { incidentApi };
