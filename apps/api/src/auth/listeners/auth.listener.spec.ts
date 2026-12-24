import { resetDeploymentModeForTests } from '@statter/utils';
import { fakeSettingsProvider } from '../../core/modules/instance-settings/testing/fake-settings';
import { MailerService } from '../../core/modules/mailer/mailer.service';
import { VerificationType } from '../constants/verification.constants';
import { VerificationCodeService } from '../services/verification-code.service';
import { AuthListener } from './auth.listener';

const build = (mailDriver = 'smtp') => {
  const send = jest.fn().mockResolvedValue(undefined);
  const create = jest.fn().mockResolvedValue('123456');
  const listener = new AuthListener(
    { create } as unknown as VerificationCodeService,
    { send } as unknown as MailerService,
    fakeSettingsProvider({
      mail: { driver: mailDriver as 'smtp' | 'log', smtp: { host: 'smtp.x' } },
    }).provider
  );
  return { listener, send, create };
};

describe('AuthListener', () => {
  const original = process.env['DEPLOYMENT_MODE'];
  const setMode = (mode: string) => {
    process.env['DEPLOYMENT_MODE'] = mode;
    resetDeploymentModeForTests();
  };
  afterEach(() => {
    if (original === undefined) delete process.env['DEPLOYMENT_MODE'];
    else process.env['DEPLOYMENT_MODE'] = original;
    resetDeploymentModeForTests();
  });

  it('hands the verification email to the mailer when mail is configured', async () => {
    setMode('self-hosted');
    const { listener, send, create } = build('smtp');
    await listener.handle({ identifier: 'a@example.com', type: VerificationType.EMAIL });
    expect(create).toHaveBeenCalledWith('a@example.com', VerificationType.EMAIL, {
      showToOwner: false,
    });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'a@example.com' }));
  });

  it('keeps a registration code for the owner and sends nothing without mail', async () => {
    setMode('self-hosted');
    const { listener, send, create } = build('log');
    await listener.handle({ identifier: 'a@example.com', type: VerificationType.EMAIL });
    expect(create).toHaveBeenCalledWith('a@example.com', VerificationType.EMAIL, {
      showToOwner: true,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('still mails (logs) a license code without mail configured', async () => {
    setMode('self-hosted');
    const { listener, send, create } = build('log');
    await listener.handle({ identifier: 'a@example.com', type: VerificationType.LICENSE_CHANGE });
    expect(create).toHaveBeenCalledWith('a@example.com', VerificationType.LICENSE_CHANGE, {
      showToOwner: false,
    });
    expect(send).toHaveBeenCalled();
  });

  it('never shows codes to an owner in cloud', async () => {
    setMode('cloud');
    const { listener, send, create } = build('log');
    await listener.handle({ identifier: 'a@example.com', type: VerificationType.EMAIL });
    expect(create).toHaveBeenCalledWith('a@example.com', VerificationType.EMAIL, {
      showToOwner: false,
    });
    expect(send).toHaveBeenCalled();
  });
});
