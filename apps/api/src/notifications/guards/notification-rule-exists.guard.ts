import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { NotificationRuleService } from '../services/notification-rule.service';

@Injectable()
export class NotificationRuleExistsGuard implements CanActivate {
  constructor(private readonly notificationRuleService: NotificationRuleService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const ruleId = request.params?.['ruleId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!ruleId || typeof ruleId !== 'string' || !workspaceId) return true;

    const rule = await this.notificationRuleService.findByIdAndWorkspaceId(ruleId, workspaceId);
    if (!rule) throw new NotFoundException('Notification rule not found');

    request.notificationRule = rule;
    return true;
  }
}
