import type {
  CreateIncidentUpdatePayload,
  CreateStatusPageComponentPayload,
  CreateStatusPageGroupPayload,
  CreateStatusPageIncidentPayload,
  CreateStatusPagePayload,
  ReorderLayoutPayload,
  StatusPage,
  StatusPageComponent,
  StatusPageDomainResponse,
  StatusPageGroup,
  StatusPageIncident,
  StatusPageIncidentsListQuery,
  StatusPageLayoutTree,
  StatusPagesListQuery,
  StatusPageSubscriber,
  StatusPageSubscribersListQuery,
  UpdateStatusPageComponentPayload,
  UpdateStatusPageGroupPayload,
  UpdateStatusPageIncidentPayload,
  UpdateStatusPagePayload,
} from '@/entities/status-page';
import type { StatusPageCapabilities } from '@/entities/billing';
import { apiClient } from './api-client';
import { normalizePaginated } from './normalize-paginated';
import type { PaginatedResponse, UploadUrlResponse } from './types';

const statusPageApi = {
  // --- pages ----------------------------------------------------------------

  async capabilities(): Promise<StatusPageCapabilities> {
    const response = await apiClient.get<StatusPageCapabilities>('/status-pages/capabilities');
    return response.data;
  },

  async list(query: StatusPagesListQuery = {}): Promise<PaginatedResponse<StatusPage>> {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? 20;
    const response = await apiClient.get<PaginatedResponse<StatusPage> | StatusPage[]>(
      '/status-pages',
      { params: query }
    );
    return normalizePaginated(response.data, page, perPage);
  },

  async getById(statusPageId: string): Promise<StatusPage> {
    const response = await apiClient.get<StatusPage>(`/status-pages/${statusPageId}`);
    return response.data;
  },

  async create(payload: CreateStatusPagePayload): Promise<StatusPage> {
    const response = await apiClient.post<StatusPage>('/status-pages', payload);
    return response.data;
  },

  async update(statusPageId: string, payload: UpdateStatusPagePayload): Promise<StatusPage> {
    const response = await apiClient.patch<StatusPage>(`/status-pages/${statusPageId}`, payload);
    return response.data;
  },

  async remove(statusPageId: string): Promise<void> {
    await apiClient.delete(`/status-pages/${statusPageId}`);
  },

  async createAssetUploadUrl(
    statusPageId: string,
    payload: { fileName: string; contentType: string; variant: 'logo' | 'favicon' }
  ): Promise<UploadUrlResponse> {
    const response = await apiClient.post<UploadUrlResponse>(
      `/status-pages/${statusPageId}/assets/upload-url`,
      payload
    );
    return response.data;
  },

  // --- custom domain --------------------------------------------------------

  async getDomain(statusPageId: string): Promise<StatusPageDomainResponse> {
    const response = await apiClient.get<StatusPageDomainResponse>(
      `/status-pages/${statusPageId}/domain`
    );
    return response.data;
  },

  async setDomain(statusPageId: string, customDomain: string): Promise<StatusPageDomainResponse> {
    const response = await apiClient.put<StatusPageDomainResponse>(
      `/status-pages/${statusPageId}/domain`,
      { customDomain }
    );
    return response.data;
  },

  async verifyDomain(statusPageId: string): Promise<StatusPageDomainResponse> {
    const response = await apiClient.post<StatusPageDomainResponse>(
      `/status-pages/${statusPageId}/domain/verify`
    );
    return response.data;
  },

  async removeDomain(statusPageId: string): Promise<StatusPage> {
    const response = await apiClient.delete<StatusPage>(`/status-pages/${statusPageId}/domain`);
    return response.data;
  },

  // --- layout ---------------------------------------------------------------

  async getLayout(statusPageId: string): Promise<StatusPageLayoutTree> {
    const response = await apiClient.get<StatusPageLayoutTree>(
      `/status-pages/${statusPageId}/layout`
    );
    return response.data;
  },

  async reorderLayout(
    statusPageId: string,
    payload: ReorderLayoutPayload
  ): Promise<StatusPageLayoutTree> {
    const response = await apiClient.post<StatusPageLayoutTree>(
      `/status-pages/${statusPageId}/layout/reorder`,
      payload
    );
    return response.data;
  },

  async createComponent(
    statusPageId: string,
    payload: CreateStatusPageComponentPayload
  ): Promise<StatusPageComponent> {
    const response = await apiClient.post<StatusPageComponent>(
      `/status-pages/${statusPageId}/components`,
      payload
    );
    return response.data;
  },

  async updateComponent(
    statusPageId: string,
    componentId: string,
    payload: UpdateStatusPageComponentPayload
  ): Promise<StatusPageComponent> {
    const response = await apiClient.patch<StatusPageComponent>(
      `/status-pages/${statusPageId}/components/${componentId}`,
      payload
    );
    return response.data;
  },

  async removeComponent(statusPageId: string, componentId: string): Promise<void> {
    await apiClient.delete(`/status-pages/${statusPageId}/components/${componentId}`);
  },

  async createGroup(
    statusPageId: string,
    payload: CreateStatusPageGroupPayload
  ): Promise<StatusPageGroup> {
    const response = await apiClient.post<StatusPageGroup>(
      `/status-pages/${statusPageId}/groups`,
      payload
    );
    return response.data;
  },

  async updateGroup(
    statusPageId: string,
    groupId: string,
    payload: UpdateStatusPageGroupPayload
  ): Promise<StatusPageGroup> {
    const response = await apiClient.patch<StatusPageGroup>(
      `/status-pages/${statusPageId}/groups/${groupId}`,
      payload
    );
    return response.data;
  },

  async removeGroup(statusPageId: string, groupId: string): Promise<void> {
    await apiClient.delete(`/status-pages/${statusPageId}/groups/${groupId}`);
  },

  // --- incidents ------------------------------------------------------------

  async listIncidents(
    statusPageId: string,
    query: StatusPageIncidentsListQuery = {}
  ): Promise<PaginatedResponse<StatusPageIncident>> {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? 20;
    const response = await apiClient.get<
      PaginatedResponse<StatusPageIncident> | StatusPageIncident[]
    >(`/status-pages/${statusPageId}/incidents`, { params: query });
    return normalizePaginated(response.data, page, perPage);
  },

  async createIncident(
    statusPageId: string,
    payload: CreateStatusPageIncidentPayload
  ): Promise<StatusPageIncident> {
    const response = await apiClient.post<StatusPageIncident>(
      `/status-pages/${statusPageId}/incidents`,
      payload
    );
    return response.data;
  },

  async updateIncident(
    statusPageId: string,
    incidentId: string,
    payload: UpdateStatusPageIncidentPayload
  ): Promise<StatusPageIncident> {
    const response = await apiClient.patch<StatusPageIncident>(
      `/status-pages/${statusPageId}/incidents/${incidentId}`,
      payload
    );
    return response.data;
  },

  async addIncidentUpdate(
    statusPageId: string,
    incidentId: string,
    payload: CreateIncidentUpdatePayload
  ): Promise<StatusPageIncident> {
    const response = await apiClient.post<StatusPageIncident>(
      `/status-pages/${statusPageId}/incidents/${incidentId}/updates`,
      payload
    );
    return response.data;
  },

  async removeIncident(statusPageId: string, incidentId: string): Promise<void> {
    await apiClient.delete(`/status-pages/${statusPageId}/incidents/${incidentId}`);
  },

  // --- subscribers ----------------------------------------------------------

  async listSubscribers(
    statusPageId: string,
    query: StatusPageSubscribersListQuery = {}
  ): Promise<PaginatedResponse<StatusPageSubscriber>> {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? 20;
    const response = await apiClient.get<
      PaginatedResponse<StatusPageSubscriber> | StatusPageSubscriber[]
    >(`/status-pages/${statusPageId}/subscribers`, { params: query });
    return normalizePaginated(response.data, page, perPage);
  },

  async removeSubscriber(statusPageId: string, subscriberId: string): Promise<void> {
    await apiClient.delete(`/status-pages/${statusPageId}/subscribers/${subscriberId}`);
  },
};

export { statusPageApi };
