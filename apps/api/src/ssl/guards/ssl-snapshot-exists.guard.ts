import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { SslSnapshotService } from '../ssl-snapshot.service';

/**
 * Resolves the TLS inspection for the current monitor (set by
 * MonitorExistsGuard). A monitor that has never been probed for TLS has no
 * snapshot yet, which is a 404 rather than an empty body.
 */
@Injectable()
export class SslSnapshotExistsGuard implements CanActivate {
  constructor(private readonly sslSnapshotService: SslSnapshotService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const monitorId = request.monitor?.id;
    if (!monitorId) return true;

    const snapshot = await this.sslSnapshotService.findByMonitorId(monitorId);
    if (!snapshot) {
      throw new NotFoundException('No TLS inspection recorded for this monitor yet');
    }

    request.sslSnapshot = snapshot;
    return true;
  }
}
