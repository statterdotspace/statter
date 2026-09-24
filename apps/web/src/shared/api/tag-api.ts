import type { CreateTagPayload, Tag, UpdateTagPayload } from '@/entities/tag';
import { apiClient } from './api-client';

const tagApi = {
  async list(): Promise<Tag[]> {
    const response = await apiClient.get<Tag[]>('/tags');
    return response.data;
  },

  async create(payload: CreateTagPayload): Promise<Tag> {
    const response = await apiClient.post<Tag>('/tags', payload);
    return response.data;
  },

  async update(id: string, payload: UpdateTagPayload): Promise<Tag> {
    const response = await apiClient.patch<Tag>(`/tags/${id}`, payload);
    return response.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/tags/${id}`);
  },
};

export { tagApi };
