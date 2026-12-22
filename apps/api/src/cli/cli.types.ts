import type { ConfigService } from '@nestjs/config';
import type { InstanceLicenseOrm, UserOrm } from '@statter/database';
import type { Repository } from 'typeorm';
import type { MailTransport } from '../core/modules/mailer/transports/mail-transport.interface';
import type { LicenseServerClient } from '../license/lib/license-server.client';
import { EXIT } from './constants/cli.constants';

export interface CliIo {
  /** Whole stdin; only read by commands that take a secret from it. */
  readStdin(): Promise<string>;
  out(line: string): void;
  err(line: string): void;
}

export interface CliDatabase {
  users: Repository<UserOrm>;
  licenses: Repository<InstanceLicenseOrm>;
  close(): Promise<void>;
}

/** Factories, so a command only builds what it needs and tests hand in fakes. */
export interface CliDeps {
  env: NodeJS.ProcessEnv;
  now(): Date;
  loadConfig(): Promise<ConfigService>;
  createMailTransport(config: ConfigService): MailTransport;
  openDatabase(config: ConfigService): Promise<CliDatabase>;
  licenseServer: Pick<LicenseServerClient, 'call'>;
  generatePassword(): string;
  mailTimeoutMs?: number;
}

export interface CliContext {
  args: string[];
  deps: CliDeps;
  io: CliIo;
}

export type CliCommand = (context: CliContext) => Promise<void>;

/** A command's expected way to stop: the message is printed to stderr as is. */
export class CliFailure extends Error {
  constructor(
    readonly exitCode: (typeof EXIT)[keyof typeof EXIT],
    message: string
  ) {
    super(message);
    this.name = 'CliFailure';
  }
}

export class CliUsageError extends CliFailure {
  constructor(usage: string) {
    super(EXIT.USAGE, usage);
  }
}
