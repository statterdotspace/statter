import { EXIT, USAGE } from './constants/cli.constants';
import { CliFailure, type CliCommand, type CliDeps, type CliIo } from './cli.types';
import { listAdminsCommand, resetAdminPasswordCommand } from './commands/admin.commands';
import {
  activateLicenseCommand,
  deactivateLicenseCommand,
  licenseStatusCommand,
} from './commands/license.commands';
import { mailStatusCommand, sendTestMailCommand } from './commands/mail.commands';
import { validateEnvCommand } from './commands/validate-env.command';
import { safeErrorCode } from './lib/safe-error-code';

const COMMANDS: Record<string, CliCommand> = {
  'validate-env': validateEnvCommand,
  'send-test-mail': sendTestMailCommand,
  'mail-status': mailStatusCommand,
  'reset-admin-password': resetAdminPasswordCommand,
  'list-admins': listAdminsCommand,
  'license-status': licenseStatusCommand,
  'activate-license': activateLicenseCommand,
  'deactivate-license': deactivateLicenseCommand,
};

/** Returns the exit code instead of exiting, so tests can drive it with fakes. */
export const runCli = async (argv: string[], deps: CliDeps, io: CliIo): Promise<number> => {
  const [name, ...args] = argv;
  const command = name !== undefined && Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
  if (!command) {
    io.err(USAGE.root);
    return EXIT.USAGE;
  }

  try {
    await command({ args, deps, io });
    return EXIT.OK;
  } catch (error) {
    if (error instanceof CliFailure) {
      io.err(error.message);
      return error.exitCode;
    }
    // An unexpected error may carry connection strings or keys, so only its code is shown.
    io.err(`error: ${safeErrorCode(error, 'unexpected')}`);
    return EXIT.FAILURE;
  }
};
