import { isForbiddenSmtpAddress, resolveSmtpHost, SMTP_HOST_BLOCKED } from './smtp-host-guard';

describe('isForbiddenSmtpAddress', () => {
  it.each([
    '127.0.0.1',
    '127.9.9.9',
    '0.0.0.0',
    '169.254.169.254',
    '::1',
    '::',
    'fe80::1',
    'febf::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:169.254.169.254',
    'not-an-ip',
  ])('rejects %s', (address) => {
    expect(isForbiddenSmtpAddress(address)).toBe(true);
  });

  it.each(['10.0.0.5', '172.16.4.1', '192.168.1.10', '8.8.8.8', '2606:4700::1111', 'fc00::1'])(
    'allows %s',
    (address) => {
      expect(isForbiddenSmtpAddress(address)).toBe(false);
    }
  );
});

describe('resolveSmtpHost', () => {
  it('returns the resolved address for an allowed host', async () => {
    await expect(resolveSmtpHost('relay.internal', async () => ['10.1.2.3'])).resolves.toBe(
      '10.1.2.3'
    );
  });

  it('rejects a name that resolves to loopback or link-local', async () => {
    await expect(resolveSmtpHost('evil.example', async () => ['127.0.0.1'])).rejects.toMatchObject({
      code: SMTP_HOST_BLOCKED,
    });
    await expect(
      resolveSmtpHost('evil.example', async () => ['169.254.169.254'])
    ).rejects.toMatchObject({ code: SMTP_HOST_BLOCKED });
  });

  it('rejects when any answer is forbidden (mixed records)', async () => {
    await expect(
      resolveSmtpHost('evil.example', async () => ['10.0.0.1', '127.0.0.1'])
    ).rejects.toMatchObject({ code: SMTP_HOST_BLOCKED });
  });

  it('checks IP literals without a lookup', async () => {
    const resolve = jest.fn();
    await expect(resolveSmtpHost('127.0.0.1', resolve)).rejects.toMatchObject({
      code: SMTP_HOST_BLOCKED,
    });
    await expect(resolveSmtpHost('192.168.0.9', resolve)).resolves.toBe('192.168.0.9');
    expect(resolve).not.toHaveBeenCalled();
  });

  it('rejects an empty answer', async () => {
    await expect(resolveSmtpHost('nx.example', async () => [])).rejects.toMatchObject({
      code: SMTP_HOST_BLOCKED,
    });
  });
});
