import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { MonitorType } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { validateMonitorConfig } from '../lib/validate-monitor-config';
import { isUndefined } from '@statter/utils';

/**
 * Runs for both create (type comes from body) and update (type and
 * config fall back to the current monitor from {@link MonitorExistsGuard}).
 */
@Injectable()
export class MonitorConfigGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const body = (request.body ?? {}) as { type?: MonitorType; config?: Record<string, unknown> };
    const current = request.monitor;

    if (current && isUndefined(body.type) && isUndefined(body.config)) {
      return true;
    }

    const nextType = body.type ?? current?.type;
    if (!nextType) return true;

    const nextConfig = body.config ?? current?.config ?? undefined;
    try {
      (body as { config?: Record<string, unknown> | null }).config = validateMonitorConfig(
        nextType,
        nextConfig,
        current?.pingToken
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    return true;
  }
}
