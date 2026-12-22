import type { ConfigService } from '@nestjs/config';
import type { EditionState } from '@statter/utils';
import { resolveEdition, verifyLicense } from '@statter/utils';
import type { InstanceLicenseOrm } from '@statter/database';
import { LicenseServerError } from '../../license/lib/license-server.client';
import {
  fingerprintLicense,
  openLicenseToken,
  sealLicenseToken,
} from '../../license/lib/license-token-codec';
import { LicenseService } from '../../license/license.service';
import { EXIT, LICENSE_APPLY_NOTICE, USAGE } from '../constants/cli.constants';
import { CliFailure, CliUsageError, type CliCommand, type CliContext } from '../cli.types';
import { loadConfigOrFail } from '../lib/load-config';
import { parseFlags } from '../lib/parse-flags';
import { readStdinLine } from '../lib/read-stdin-line';
import { withDatabase } from '../lib/with-database';

const iso = (date: Date | null | undefined) => (date ? date.toISOString() : '');

const EMPTY_STATUS = {
  edition: 'community',
  state: 'none',
  fingerprint: '',
  expires_at: '',
  last_validated_at: '',
  grace_ends_at: '',
  instance_id: '',
  last_error: '',
};

const secretsKeyOf = (config: ConfigService) => config.get<string>('monitorSecrets.key');

/** Same stored-token handling as the edition refresher; an unreadable token degrades to Community. */
const resolveFromRow = (row: InstanceLicenseOrm, secretsKey: string | undefined, now: Date) => {
  let token: string | null = null;
  let decryptFailed = false;
  if (row.licenseToken) {
    try {
      token = openLicenseToken(row.licenseToken, secretsKey);
    } catch {
      decryptFailed = true;
    }
  }
  const edition: EditionState = resolveEdition({
    token,
    lastValidatedAt: row.lastValidatedAt,
    revokedAt: row.revokedAt,
    now,
  });
  return { edition, token, decryptFailed };
};

/** Best effort, like the controller: the old activation ages out on the server if this fails. */
const deactivateOnServer = async (
  { deps }: CliContext,
  row: InstanceLicenseOrm,
  secretsKey: string | undefined
): Promise<void> => {
  if (!row.licenseToken) return;
  try {
    const token = openLicenseToken(row.licenseToken, secretsKey);
    const local = verifyLicense(token, deps.now());
    if (local.status !== 'invalid') {
      await deps.licenseServer.call(
        'deactivate',
        { licenseKey: token, instanceId: row.instanceId },
        local.payload.lid
      );
    }
  } catch {
    // Never blocks the change and the error is never printed.
  }
};

const printEdition = (context: CliContext, edition: EditionState) => {
  context.io.out(
    `edition=${edition.edition} state=${edition.state} expires_at=${iso(edition.expiresAt)}`
  );
  context.io.out(LICENSE_APPLY_NOTICE);
};

const activationFailure = (error: unknown): CliFailure => {
  const code = error instanceof LicenseServerError ? error.code : 'network';
  return new CliFailure(EXIT.FAILURE, `License server refused or was unreachable: ${code}`);
};

export const licenseStatusCommand: CliCommand = async (context) => {
  parseFlags(context.args, {}, USAGE.licenseStatus);
  const config = await loadConfigOrFail(context);

  const lines = await withDatabase(context, config, async (db) => {
    // Read-only on purpose: a status check must not create the singleton row.
    const row = await new LicenseService(db.licenses).getRow();
    if (!row) return EMPTY_STATUS;
    const { edition, decryptFailed } = resolveFromRow(
      row,
      secretsKeyOf(config),
      context.deps.now()
    );
    return {
      edition: edition.edition,
      state: decryptFailed ? 'invalid' : edition.state,
      fingerprint: row.licenseFingerprint ?? '',
      expires_at: iso(edition.expiresAt),
      last_validated_at: iso(row.lastValidatedAt),
      grace_ends_at: iso(edition.graceEndsAt),
      instance_id: row.instanceId,
      last_error: decryptFailed ? 'decrypt_failed' : (row.lastValidationError ?? ''),
    };
  });
  for (const [key, value] of Object.entries(lines)) context.io.out(`${key}=${value}`);
};

export const activateLicenseCommand: CliCommand = async (context) => {
  const flags = parseFlags(
    context.args,
    { 'key-stdin': { type: 'boolean' } },
    USAGE.activateLicense
  );
  if (!flags['key-stdin']) throw new CliUsageError(USAGE.activateLicense);

  const licenseKey = (await readStdinLine(context.io)).trim();
  if (!licenseKey) throw new CliUsageError(USAGE.activateLicense);

  const now = context.deps.now();
  const local = verifyLicense(licenseKey, now);
  if (local.status === 'invalid') throw new CliFailure(EXIT.FAILURE, 'invalid license');
  if (local.status === 'expired') throw new CliFailure(EXIT.FAILURE, 'expired license');

  const config = await loadConfigOrFail(context);
  const secretsKey = secretsKeyOf(config);

  const edition = await withDatabase(context, config, async (db) => {
    const service = new LicenseService(db.licenses);
    const row = await service.ensureRow();

    // Replacing A with B: free A's activation first so it does not linger on the server.
    await deactivateOnServer(context, row, secretsKey);

    let token = licenseKey;
    try {
      const attestation = await context.deps.licenseServer.call(
        'activate',
        { licenseKey, instanceId: row.instanceId },
        local.payload.lid
      );
      if (attestation.renewedToken) {
        const renewed = verifyLicense(attestation.renewedToken, now);
        if (renewed.status !== 'invalid' && renewed.payload.lid === local.payload.lid) {
          token = attestation.renewedToken;
        }
      }
    } catch (error) {
      throw activationFailure(error);
    }

    let sealed: string;
    try {
      sealed = sealLicenseToken(token, secretsKey);
    } catch {
      throw new CliFailure(EXIT.CONFIG, 'MONITOR_SECRETS_KEY is required to store the license');
    }
    await service.saveActivation({
      token: sealed,
      fingerprint: fingerprintLicense(token),
      userId: null,
      activatedAt: now,
      validatedAt: now,
    });

    return resolveEdition({ token, lastValidatedAt: now, revokedAt: null, now });
  });
  printEdition(context, edition);
};

export const deactivateLicenseCommand: CliCommand = async (context) => {
  parseFlags(context.args, {}, USAGE.deactivateLicense);
  const config = await loadConfigOrFail(context);

  await withDatabase(context, config, async (db) => {
    const service = new LicenseService(db.licenses);
    await deactivateOnServer(context, await service.ensureRow(), secretsKeyOf(config));
    await service.clear();
  });
  printEdition(
    context,
    resolveEdition({ token: null, lastValidatedAt: null, revokedAt: null, now: context.deps.now() })
  );
};
