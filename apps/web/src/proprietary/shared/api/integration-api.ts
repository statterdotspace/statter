// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import type {
  CreateIntegrationTargetPayload,
  ExternalContainer,
  GithubAppSetup,
  ExternalFieldOptions,
  IncidentExternalIssue,
  IntegrationCapabilities,
  IntegrationConnection,
  IntegrationDeliveryFilter,
  IntegrationDelivery,
  IntegrationTarget,
  IntegrationTestResult,
  OauthAuthorization,
  StartGitlabAppPayload,
  StartGithubAppPayload,
  UpdateIntegrationTargetPayload,
  WebhookSecret,
} from '@/proprietary/entities/integration';
import { apiClient } from '@/shared/api';
import type { PaginatedResponse, SuccessResponse } from '@/shared/api';

const integrationApi = {
  async list(): Promise<IntegrationConnection[]> {
    const response = await apiClient.get<IntegrationConnection[]>('/integrations');
    return response.data;
  },

  async capabilities(): Promise<IntegrationCapabilities> {
    const response = await apiClient.get<IntegrationCapabilities>('/integrations/capabilities');
    return response.data;
  },

  async deliveries(params: {
    connectionId?: string;
    page: number;
    perPage: number;
    status?: Exclude<IntegrationDeliveryFilter, 'all'>;
  }): Promise<PaginatedResponse<IntegrationDelivery>> {
    const response = await apiClient.get<PaginatedResponse<IntegrationDelivery>>(
      '/integrations/deliveries',
      { params }
    );
    return response.data;
  },

  async retryDelivery(id: string): Promise<IntegrationDelivery> {
    const response = await apiClient.post<IntegrationDelivery>(
      `/integrations/deliveries/${id}/retry`
    );
    return response.data;
  },

  async startGithubApp(payload: StartGithubAppPayload): Promise<GithubAppSetup> {
    const response = await apiClient.post<GithubAppSetup>(
      '/integrations/connect/github/app-manifest',
      payload
    );
    return response.data;
  },

  async continueGithubApp(id: string): Promise<GithubAppSetup> {
    const response = await apiClient.post<GithubAppSetup>(
      `/integrations/connect/github/${id}/continue`
    );
    return response.data;
  },

  async startGitlabApp(payload: StartGitlabAppPayload): Promise<OauthAuthorization> {
    const response = await apiClient.post<OauthAuthorization>(
      '/integrations/connect/gitlab/app',
      payload
    );
    return response.data;
  },

  async reauthorize(id: string): Promise<OauthAuthorization> {
    const response = await apiClient.post<OauthAuthorization>(`/integrations/${id}/reauthorize`);
    return response.data;
  },

  async remove(id: string): Promise<SuccessResponse> {
    const response = await apiClient.delete<SuccessResponse>(`/integrations/${id}`);
    return response.data;
  },

  async test(id: string): Promise<IntegrationTestResult> {
    const response = await apiClient.post<IntegrationTestResult>(`/integrations/${id}/test`);
    return response.data;
  },

  async rotateWebhookSecret(id: string): Promise<WebhookSecret> {
    const response = await apiClient.post<WebhookSecret>(
      `/integrations/${id}/rotate-webhook-secret`
    );
    return response.data;
  },

  async listAllTargets(): Promise<IntegrationTarget[]> {
    const response = await apiClient.get<IntegrationTarget[]>('/integrations/targets');
    return response.data;
  },

  async listContainers(integrationId: string, query: string): Promise<ExternalContainer[]> {
    const response = await apiClient.get<ExternalContainer[]>(
      `/integrations/${integrationId}/targets/options`,
      { params: query ? { query } : undefined }
    );
    return response.data;
  },

  async listFieldOptions(
    integrationId: string,
    containerId: string
  ): Promise<ExternalFieldOptions> {
    const response = await apiClient.get<ExternalFieldOptions>(
      `/integrations/${integrationId}/targets/options/${encodeURIComponent(containerId)}/fields`
    );
    return response.data;
  },

  async createTarget(
    integrationId: string,
    payload: CreateIntegrationTargetPayload
  ): Promise<IntegrationTarget> {
    const response = await apiClient.post<IntegrationTarget>(
      `/integrations/${integrationId}/targets`,
      payload
    );
    return response.data;
  },

  async updateTarget(
    integrationId: string,
    targetId: string,
    payload: UpdateIntegrationTargetPayload
  ): Promise<IntegrationTarget> {
    const response = await apiClient.patch<IntegrationTarget>(
      `/integrations/${integrationId}/targets/${targetId}`,
      payload
    );
    return response.data;
  },

  async removeTarget(integrationId: string, targetId: string): Promise<SuccessResponse> {
    const response = await apiClient.delete<SuccessResponse>(
      `/integrations/${integrationId}/targets/${targetId}`
    );
    return response.data;
  },

  async listExternalIssues(incidentId: string): Promise<IncidentExternalIssue[]> {
    const response = await apiClient.get<IncidentExternalIssue[]>(
      `/incidents/${incidentId}/external-issues`
    );
    return response.data;
  },

  async createExternalIssue(incidentId: string, targetId: string): Promise<{ queued: boolean }> {
    const response = await apiClient.post<{ queued: boolean }>(
      `/incidents/${incidentId}/external-issues`,
      { targetId }
    );
    return response.data;
  },

  async unlinkExternalIssue(incidentId: string, externalIssueId: string): Promise<SuccessResponse> {
    const response = await apiClient.delete<SuccessResponse>(
      `/incidents/${incidentId}/external-issues/${externalIssueId}`
    );
    return response.data;
  },
};

export { integrationApi };
