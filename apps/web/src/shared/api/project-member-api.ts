import type {
  CreateProjectMemberPayload,
  ProjectMember,
  UpdateProjectMemberPayload,
} from '@/entities';
import type { SuccessResponse } from './types';
import { apiClient } from './api-client';

const projectMemberApi = {
  async list(projectId: string): Promise<ProjectMember[]> {
    const response = await apiClient.get<ProjectMember[]>(`/projects/${projectId}/members`);
    return response.data;
  },

  async create(projectId: string, payload: CreateProjectMemberPayload): Promise<ProjectMember> {
    const response = await apiClient.post<ProjectMember>(
      `/projects/${projectId}/members`,
      payload
    );
    return response.data;
  },

  async update(
    projectId: string,
    memberId: string,
    payload: UpdateProjectMemberPayload
  ): Promise<ProjectMember> {
    const response = await apiClient.patch<ProjectMember>(
      `/projects/${projectId}/members/${memberId}`,
      payload
    );
    return response.data;
  },

  async remove(projectId: string, memberId: string): Promise<SuccessResponse> {
    const response = await apiClient.delete<SuccessResponse>(
      `/projects/${projectId}/members/${memberId}`
    );
    return response.data;
  },
};

export { projectMemberApi };
