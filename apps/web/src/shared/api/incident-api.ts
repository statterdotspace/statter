import type {
  AssignIncidentPayload,
  CommentIncidentPayload,
  Incident,
  IncidentEvent,
  IncidentListQuery,
  NoteIncidentPayload,
  UpdateIncidentSeverityPayload,
} from '@/entities/incident';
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

  /** Detection, notifications, escalations, comments and the resolution. */
  async timeline(incidentId: string): Promise<IncidentEvent[]> {
    const response = await apiClient.get<IncidentEvent[]>(`/incidents/${incidentId}/timeline`);
    return response.data;
  },

  /** Taking ownership — this is what stops the escalation chain. */
  async acknowledge(incidentId: string): Promise<Incident> {
    const response = await apiClient.post<Incident>(`/incidents/${incidentId}/acknowledge`);
    return response.data;
  },

  async assign(incidentId: string, payload: AssignIncidentPayload): Promise<Incident> {
    const response = await apiClient.post<Incident>(`/incidents/${incidentId}/assign`, payload);
    return response.data;
  },

  async comment(incidentId: string, payload: CommentIncidentPayload): Promise<IncidentEvent> {
    const response = await apiClient.post<IncidentEvent>(
      `/incidents/${incidentId}/comment`,
      payload
    );
    return response.data;
  },

  async note(incidentId: string, payload: NoteIncidentPayload): Promise<IncidentEvent> {
    const response = await apiClient.post<IncidentEvent>(`/incidents/${incidentId}/note`, payload);
    return response.data;
  },

  async changeSeverity(
    incidentId: string,
    payload: UpdateIncidentSeverityPayload
  ): Promise<Incident> {
    const response = await apiClient.post<Incident>(`/incidents/${incidentId}/severity`, payload);
    return response.data;
  },

  async resolve(incidentId: string): Promise<Incident> {
    const response = await apiClient.post<Incident>(`/incidents/${incidentId}/resolve`);
    return response.data;
  },
};

export { incidentApi };
