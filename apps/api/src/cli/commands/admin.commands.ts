import { isPlaceholderSecret } from '@statter/config';
import { EnumUserRole } from '@statter/database';
import { hashPassword } from '../../auth/helpers/password.helpers';
import { UsersService } from '../../users/users.service';
import { EXIT, MIN_ADMIN_PASSWORD_LENGTH, USAGE } from '../constants/cli.constants';
import { CliFailure, CliUsageError, type CliCommand } from '../cli.types';
import { loadConfigOrFail } from '../lib/load-config';
import { parseFlags } from '../lib/parse-flags';
import { readStdinLine } from '../lib/read-stdin-line';
import { withDatabase } from '../lib/with-database';

export const resetAdminPasswordCommand: CliCommand = async (context) => {
  const flags = parseFlags(
    context.args,
    { email: { type: 'string' }, 'password-stdin': { type: 'boolean' } },
    USAGE.resetAdminPassword
  );
  if (!flags.email) throw new CliUsageError(USAGE.resetAdminPassword);

  const generated = !flags['password-stdin'];
  const password = generated ? context.deps.generatePassword() : await readStdinLine(context.io);

  if (!generated) {
    if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
      throw new CliFailure(
        EXIT.FAILURE,
        `Password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters`
      );
    }
    if (isPlaceholderSecret(password)) {
      throw new CliFailure(EXIT.FAILURE, 'Password is a placeholder or a well-known weak value');
    }
  }

  const config = await loadConfigOrFail(context);
  await withDatabase(context, config, async (db) => {
    const usersService = new UsersService(db.users);
    const user = await usersService.findByEmail(flags.email as string);
    if (!user) throw new CliFailure(EXIT.NOT_FOUND, 'user not found');

    await usersService.update(user.id, { passwordHash: await hashPassword(password) });
  });

  // Access tokens are stateless JWTs with no server-side store, so they cannot be revoked here.
  if (generated) context.io.out(`PASSWORD=${password}`);
};

export const listAdminsCommand: CliCommand = async (context) => {
  parseFlags(context.args, {}, USAGE.listAdmins);
  const config = await loadConfigOrFail(context);

  const admins = await withDatabase(context, config, (db) =>
    db.users.find({ where: { role: EnumUserRole.ADMIN }, order: { createdAt: 'ASC' } })
  );
  for (const admin of admins) {
    context.io.out(`${admin.email}\t${admin.role}\t${admin.verifiedAt !== null}`);
  }
};
