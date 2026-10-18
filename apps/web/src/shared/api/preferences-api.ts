import type {
  UpdateWorkspacePreferencesPayload,
  WorkspacePreferences,
} from '@/entities/workspace-preferences';
import { apiClient } from './api-client';

const preferencesApi = {
  async get(): Promise<WorkspacePreferences> {
    const response = await apiClient.get<WorkspacePreferences>('/workspaces/current/preferences');
    return response.data;
  },

  async update(payload: UpdateWorkspacePreferencesPayload): Promise<WorkspacePreferences> {
    const response = await apiClient.patch<WorkspacePreferences>(
      '/workspaces/current/preferences',
      payload
    );
    return response.data;
  },
};

export { preferencesApi };
