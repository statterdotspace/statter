import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnumUserProvider, EnumUserRole } from '@statter/database';
import { isPlaceholderSecret } from '@statter/config';
import { extractUsernameFromEmail, isSelfHosted, normalizeEmail } from '@statter/utils';
import { hashPassword } from '../../auth/helpers/password.helpers';
import { UsersService } from '../../users/users.service';

const MIN_PASSWORD_LENGTH = 12;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class InstanceBootstrapTask implements OnApplicationBootstrap {
  private readonly logger = new Logger(InstanceBootstrapTask.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly usersService: UsersService
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!isSelfHosted()) return;

    const rawEmail = this.configService.get<string>('deployment.bootstrapAdminEmail')?.trim();
    const email = rawEmail ? normalizeEmail(rawEmail) : rawEmail;
    const password = this.configService.get<string>('deployment.bootstrapAdminPassword');
    if (!email && !password) return;

    // Once an account exists the variables do nothing, so a lone email left behind by
    // `statter forget-admin-password` is not worth a warning.
    if ((await this.usersService.countAll()) > 0) return;

    if (!email || !password) {
      this.logger.warn(
        'BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must both be set; skipping bootstrap.'
      );
      return;
    }

    if (!EMAIL_PATTERN.test(email)) {
      throw new Error('BOOTSTRAP_ADMIN_EMAIL is not a valid email address');
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(
        `BOOTSTRAP_ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters`
      );
    }

    if (isPlaceholderSecret(password)) {
      throw new Error('BOOTSTRAP_ADMIN_PASSWORD is a placeholder or a well-known weak value');
    }

    // Email is not unique at the database level, so re-check right before inserting to narrow
    // the window when several replicas start together.
    const existing = await this.usersService.findByEmail(email);
    if (existing?.verifiedAt) return;

    const admin = {
      passwordHash: await hashPassword(password),
      provider: EnumUserProvider.EMAIL,
      verifiedAt: new Date(),
      role: EnumUserRole.ADMIN,
    };
    // An unconfirmed sign-up with this email is replaced, so it cannot keep a password of its own.
    if (existing) await this.usersService.update(existing.id, admin);
    else
      await this.usersService.create({
        ...admin,
        email,
        username: extractUsernameFromEmail(email),
        firstName: 'Admin',
      });

    this.logger.log('Created the bootstrap administrator account.');
  }
}
