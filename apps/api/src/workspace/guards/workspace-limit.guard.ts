import { CanActivate, ForbiddenException, Injectable } from '@nestjs/common';
import { isSelfHosted } from '@statter/utils';
import { getSelfHostedTier } from '../../billing/helpers/get-effective-plan';
import { limitMessage } from '../../billing/helpers/entitlement-message';
import { getMaxWorkspaces } from '../../billing/helpers/get-max-workspaces';
import { WorkspaceService } from '../workspace.service';

@Injectable()
export class WorkspaceLimitGuard implements CanActivate {
  constructor(private readonly workspaceService: WorkspaceService) {}

  async canActivate(): Promise<boolean> {
    if (!isSelfHosted()) return true;

    const max = getMaxWorkspaces(getSelfHostedTier());
    if ((await this.workspaceService.countAll()) >= max) {
      throw new ForbiddenException(
        limitMessage(
          `This instance allows up to ${max} workspaces. Activate a license to raise the limit.`,
          'workspaces',
          max
        )
      );
    }
    return true;
  }
}
