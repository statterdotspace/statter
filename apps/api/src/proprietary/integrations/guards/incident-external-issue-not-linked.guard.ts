// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../../core/types/request-context.types';
import { IncidentExternalIssueService } from '../services/incident-external-issue.service';

@Injectable()
export class IncidentExternalIssueNotLinkedGuard implements CanActivate {
  constructor(private readonly externalIssueService: IncidentExternalIssueService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const incident = request.incident;
    const target = request.integrationTarget;

    if (!incident || !target) return true;

    const existing = await this.externalIssueService.findByIncidentIdAndTargetId(
      incident.id,
      target.id,
      incident.workspaceId
    );
    if (existing) {
      throw new ConflictException('This incident already has an issue in that target');
    }

    return true;
  }
}
