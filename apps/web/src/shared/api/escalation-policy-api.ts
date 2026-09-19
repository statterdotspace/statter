import type {
  CreateEscalationPolicyPayload,
  EscalationPolicy,
  UpdateEscalationPolicyPayload,
} from '@/entities/escalation-policy';
import { apiClient } from './api-client';

const escalationPolicyApi = {
  async list(): Promise<EscalationPolicy[]> {
    const response = await apiClient.get<EscalationPolicy[]>('/escalation-policies');
    return response.data;
  },

  async create(payload: CreateEscalationPolicyPayload): Promise<EscalationPolicy> {
    const response = await apiClient.post<EscalationPolicy>('/escalation-policies', payload);
    return response.data;
  },

  async update(id: string, payload: UpdateEscalationPolicyPayload): Promise<EscalationPolicy> {
    const response = await apiClient.patch<EscalationPolicy>(
      `/escalation-policies/${id}`,
      payload
    );
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/escalation-policies/${id}`);
  },
};

export { escalationPolicyApi };
