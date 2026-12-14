import { ConfigService } from '@nestjs/config';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { EnumUserRole } from '@statter/database';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ROLES_METADATA_KEY } from '../auth/constants/metadata.constants';
import { VerificationCodeService } from '../auth/services/verification-code.service';
import { SelfHostedOnlyGuard } from '../core/guards/self-hosted-only.guard';
import { InstanceAdminController } from './instance-admin.controller';

const build = (mailDriver: string) => {
  const entries = [{ email: 'a@example.com', code: '123456', expiresAt: new Date('2026-01-01') }];
  const listDisplayCodes = jest.fn().mockResolvedValue(entries);
  const values: Record<string, unknown> = { 'mail.driver': mailDriver, 'mail.smtp.host': 'smtp.x' };
  const controller = new InstanceAdminController(
    { get: (key: string) => values[key] } as unknown as ConfigService,
    { listDisplayCodes } as unknown as VerificationCodeService
  );
  return { controller, listDisplayCodes };
};

describe('InstanceAdminController', () => {
  it('lists the pending codes when mail is not configured', async () => {
    const { controller } = build('log');
    await expect(controller.getPendingVerifications()).resolves.toEqual([
      { email: 'a@example.com', code: '123456', expiresAt: new Date('2026-01-01') },
    ]);
  });

  it('returns nothing, and does not read Redis, when mail is configured', async () => {
    const { controller, listDisplayCodes } = build('smtp');
    await expect(controller.getPendingVerifications()).resolves.toEqual([]);
    expect(listDisplayCodes).not.toHaveBeenCalled();
  });

  it('is restricted to administrators and to self-hosted', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, InstanceAdminController) as unknown[];
    expect(guards).toEqual(expect.arrayContaining([RolesGuard, SelfHostedOnlyGuard]));
    expect(Reflect.getMetadata(ROLES_METADATA_KEY, InstanceAdminController)).toEqual([
      EnumUserRole.ADMIN,
    ]);
  });
});
