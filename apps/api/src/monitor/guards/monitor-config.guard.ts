import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { MonitorType } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { validateMonitorConfig } from '../lib/validate-monitor-config';

/**
 * Validates and normalizes `body.config` against the monitor type, then
 * writes the result back to `body.config` so the controller can consume it
 * as-is. Runs for both create (type comes from body) and update (type and
 * config fall back to the current monitor from {@link MonitorExistsGuard}).
 *
 * For update, if neither `type` nor `config` is supplied, the guard is a
 * no-op — matching the existing controller semantics where `patch.config`
 * is only touched when one of them changes.
 */
@Injectable()
export class MonitorConfigGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const body = (request.body ?? {}) as { type?: MonitorType; config?: Record<string, unknown> };
    const current = request.monitor;

    if (current && body.type === undefined && body.config === undefined) {
      return true;
    }

    const nextType = body.type ?? current?.type;
    if (!nextType) return true;

    const nextConfig = body.config ?? current?.config ?? undefined;
    (body as { config?: Record<string, unknown> | null }).config = validateMonitorConfig(
      nextType,
      nextConfig,
      // Preserve the ping token across edits — it is the monitor's credential.
      current?.pingToken
    );
    return true;
  }
}
