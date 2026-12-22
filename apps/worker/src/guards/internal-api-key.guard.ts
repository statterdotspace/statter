import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { INTERNAL_API_KEY_HEADER, safeEqualSecret } from '@statter/utils';

/** The only thing protecting the worker's open port. */
@Injectable()
export class InternalApiKeyGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ headers: Record<string, string> }>();
    const provided = request.headers[INTERNAL_API_KEY_HEADER];
    const expected = this.configService.getOrThrow<string>('app.internalApiKey');

    if (!safeEqualSecret(provided, expected)) {
      throw new UnauthorizedException('Invalid internal API key');
    }

    return true;
  }
}
