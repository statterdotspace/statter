import type {
  CreateOnCallSchedulePayload,
  CurrentOnCall,
  OnCallSchedule,
  UpdateOnCallSchedulePayload,
} from '@/entities/on-call-schedule';
import { apiClient } from './api-client';

const onCallScheduleApi = {
  async list(): Promise<OnCallSchedule[]> {
    const response = await apiClient.get<OnCallSchedule[]>('/on-call-schedules');
    return response.data;
  },

  async create(payload: CreateOnCallSchedulePayload): Promise<OnCallSchedule> {
    const response = await apiClient.post<OnCallSchedule>('/on-call-schedules', payload);
    return response.data;
  },

  async update(id: string, payload: UpdateOnCallSchedulePayload): Promise<OnCallSchedule> {
    const response = await apiClient.patch<OnCallSchedule>(`/on-call-schedules/${id}`, payload);
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/on-call-schedules/${id}`);
  },

  /** Who is carrying the pager right now. */
  async current(id: string): Promise<CurrentOnCall> {
    const response = await apiClient.get<CurrentOnCall>(`/on-call-schedules/${id}/current`);
    return response.data;
  },
};

export { onCallScheduleApi };
