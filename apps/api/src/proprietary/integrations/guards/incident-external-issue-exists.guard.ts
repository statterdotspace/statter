// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { RequestContext } from '../../../core/types/request-context.types';
import { IncidentExternalIssueService } from '../services/incident-external-issue.service';

@Injectable()
export class IncidentExternalIssueExistsGuard implements CanActivate {
  constructor(private readonly externalIssueService: IncidentExternalIssueService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const externalIssueId = request.params?.['externalIssueId'];
    const incident = request.incident;

    if (!externalIssueId || typeof externalIssueId !== 'string' || !incident) return true;

    if (!isUUID(externalIssueId)) throw new NotFoundException('External issue not found');

    const link = await this.externalIssueService.findByIdAndIncidentIdAndWorkspaceId(
      externalIssueId,
      incident.id,
      incident.workspaceId
    );
    if (!link) throw new NotFoundException('External issue not found');

    request.incidentExternalIssue = link;
    return true;
  }
}
