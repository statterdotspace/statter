import { ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { OAuthStrategyRegistry } from '../strategies/oauth-strategy.registry';

@Injectable()
export class GithubAuthGuard extends AuthGuard('github') {
  constructor(private readonly registry: OAuthStrategyRegistry) {
    super();
  }

  canActivate(context: ExecutionContext) {
    // Enabled in the settings *and* complete (client id + secret); anything else is not offered.
    this.registry.sync();
    if (!this.registry.isActive('github')) throw new NotFoundException();
    return super.canActivate(context);
  }
}
