import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { RawBodyRequest } from '@nestjs/common';
import { Request } from 'express';
import { PaddleService } from '../../core/modules/paddle/paddle.service';
import { RequestContext } from '../../core/types/request-context.types';

/**
 * Verifies the Paddle webhook signature and unmarshals the event onto
 * `request.paddleEvent`. Any tampering or bad payload becomes a 401.
 */
@Injectable()
export class PaddleWebhookSignatureGuard implements CanActivate {
  constructor(private readonly paddleService: PaddleService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RawBodyRequest<Request> & RequestContext>();
    const signature = request.headers['paddle-signature'];
    const signatureValue = Array.isArray(signature) ? signature[0] : signature;

    if (!request.rawBody || !signatureValue) {
      throw new UnauthorizedException('Missing webhook signature');
    }

    try {
      request.paddleEvent = await this.paddleService.unmarshalWebhook(
        request.rawBody.toString(),
        signatureValue
      );
    } catch {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    return true;
  }
}
