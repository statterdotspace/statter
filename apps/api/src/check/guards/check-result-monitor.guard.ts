import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { isString } from '@statter/utils';
import { RequestContext } from '../../core/types/request-context.types';
import { MonitorService } from '../../monitor/monitor.service';

/**
 * The monitor id arrives in the body, not the path, and an internal call carries no
 * workspace header. A missing or non-string id is left to the validation pipe.
 */
@Injectable()
export class CheckResultMonitorGuard implements CanActivate {
  constructor(private readonly monitorService: MonitorService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();
    const monitorId = (request.body as { monitorId?: unknown } | undefined)?.monitorId;

    if (!monitorId || !isString(monitorId)) {
      return true;
    }

    const monitor = await this.monitorService.findById(monitorId);

    if (!monitor) {
      throw new NotFoundException('Monitor not found');
    }

    request.monitor = monitor;
    return true;
  }
}
