import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { isCloud } from '@statter/utils';
import { InstanceSettingsProvider } from '../../core/modules/instance-settings/instance-settings.provider';
import { InvitationsService } from '../../invitations/invitations.service';
import { UsersService } from '../../users/users.service';
import { isRegistrationOpen } from '../lib/registration-policy';

@Injectable()
export class RegistrationOpenGuard implements CanActivate {
  constructor(
    private readonly settings: InstanceSettingsProvider,
    private readonly usersService: UsersService,
    private readonly invitationsService: InvitationsService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (isCloud()) return true;
    if (this.settings.snapshot().registrationOpen) return true;

    const request = context.switchToHttp().getRequest<{ body?: { email?: unknown } }>();
    const email = request.body?.email;

    const userCount = await this.usersService.countAll();
    const hasPendingInvite =
      userCount > 0 && typeof email === 'string'
        ? await this.invitationsService.existsPendingByEmail(email, new Date())
        : false;

    const open = isRegistrationOpen({
      isCloud: false,
      openByConfig: false,
      userCount,
      hasPendingInvite,
    });
    if (!open) throw new ForbiddenException('Registration is closed');

    return true;
  }
}
