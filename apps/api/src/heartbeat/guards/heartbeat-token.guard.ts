import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { isString } from '@statter/utils';
import { RequestContext } from '../../core/types/request-context.types';
import { HeartbeatService } from '../heartbeat.service';

/**
 * Resolves a public ping route's `:token` to its heartbeat monitor and attaches
 * it as `request.monitor`. The token in the URL is the only credential, so an
 * unknown token is a 404 — this guard owns that check and throws on miss.
 */
@Injectable()
export class HeartbeatTokenGuard implements CanActivate {
  constructor(private readonly heartbeatService: HeartbeatService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();
    const token = request.params?.token;

    if (!token || !isString(token)) throw new NotFoundException('Heartbeat not found');

    const monitor = await this.heartbeatService.findByPingToken(token);
    if (!monitor) throw new NotFoundException('Heartbeat not found');

    request.monitor = monitor;
    return true;
  }
}
