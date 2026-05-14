import type {
  CreateMaintenanceWindowPayload,
  MaintenanceWindow,
  MaintenanceWindowsListQuery,
  UpdateMaintenanceWindowPayload,
} from '@/entities/maintenance-window';
import type { PaginatedResponse } from './types';
import { apiClient } from './api-client';
import { normalizePaginated } from './normalize-paginated';

const maintenanceWindowApi = {
  async list(
    query: MaintenanceWindowsListQuery = {}
  ): Promise<PaginatedResponse<MaintenanceWindow>> {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? 20;
    const response = await apiClient.get<PaginatedResponse<MaintenanceWindow> | MaintenanceWindow[]>(
      '/maintenance-windows',
      { params: query }
    );
    return normalizePaginated(response.data, page, perPage);
  },

  async create(payload: CreateMaintenanceWindowPayload): Promise<MaintenanceWindow> {
    const response = await apiClient.post<MaintenanceWindow>('/maintenance-windows', payload);
    return response.data;
  },

  async update(id: string, payload: UpdateMaintenanceWindowPayload): Promise<MaintenanceWindow> {
    const response = await apiClient.patch<MaintenanceWindow>(
      `/maintenance-windows/${id}`,
      payload
    );
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/maintenance-windows/${id}`);
  },
};

export { maintenanceWindowApi };
