// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IncidentExternalIssueOrm } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';

export const CurrentIncidentExternalIssue = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): IncidentExternalIssueOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.incidentExternalIssue ?? null;
  }
);
