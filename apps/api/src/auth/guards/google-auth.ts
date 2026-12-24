import { ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { OAuthStrategyRegistry } from '../strategies/oauth-strategy.registry';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  constructor(private readonly registry: OAuthStrategyRegistry) {
    super();
  }

  canActivate(context: ExecutionContext) {
    // Enabled in the settings *and* complete (client id + secret); anything else is not offered.
    this.registry.sync();
    if (!this.registry.isActive('google')) throw new NotFoundException();
    return super.canActivate(context);
  }
}
