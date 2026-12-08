import { describe, expect, it } from '@jest/globals';
import { isBlockedAddress, resolvePublicTarget } from './resolve-public-target';

describe('isBlockedAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '::1',
    '::',
    'fe80::1',
    'fd00::1',
    '::ffff:127.0.0.1',
    '::ffff:10.0.0.1',
    '::ffff:a00:1',
    'not-an-ip',
  ])('blocks %s', (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each(['8.8.8.8', '1.1.1.1', '172.32.0.1', '::ffff:8.8.8.8', '2606:4700:4700::1111'])(
    'allows %s',
    (address) => {
      expect(isBlockedAddress(address)).toBe(false);
    }
  );
});

describe('resolvePublicTarget', () => {
  it('rejects a private IP literal', async () => {
    await expect(resolvePublicTarget('10.0.0.5', false)).rejects.toThrow(/private or reserved/);
  });

  it('resolves a hostname pointing at loopback, then rejects it', async () => {
    await expect(resolvePublicTarget('localhost', false)).rejects.toThrow(/private or reserved/);
  });

  it('lets private targets through when explicitly allowed', async () => {
    await expect(resolvePublicTarget('127.0.0.1', true)).resolves.toBe('127.0.0.1');
  });

  it('returns a public IP literal as is', async () => {
    await expect(resolvePublicTarget('8.8.8.8', false)).resolves.toBe('8.8.8.8');
  });
});
