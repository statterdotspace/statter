import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { OnCallScheduleService } from '../services/on-call-schedule.service';

@Injectable()
export class OnCallScheduleExistsGuard implements CanActivate {
  constructor(private readonly onCallScheduleService: OnCallScheduleService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const scheduleId = request.params?.['scheduleId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!scheduleId || typeof scheduleId !== 'string' || !workspaceId) return true;

    const schedule = await this.onCallScheduleService.findByIdAndWorkspaceId(
      scheduleId,
      workspaceId
    );
    if (!schedule) throw new NotFoundException('On-call schedule not found');

    request.onCallSchedule = schedule;
    return true;
  }
}
