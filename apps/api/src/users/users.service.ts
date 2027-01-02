import { Injectable } from '@nestjs/common';
import { In, Raw, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { UserOrm } from '@statter/database';
import { normalizeEmail } from '@statter/utils';
import type { CreateUserParams, UpdateUserParams } from './types/user-params.types';

const AUTH_SELECT = {
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  email: true,
  username: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  passwordHash: true,
  verifiedAt: true,
  isTwoFactorEnabled: true,
  role: true,
  provider: true,
  timezone: true,
} as const;

/** Case-insensitive match for rows stored before emails were normalised. */
const emailEqualsIgnoreCase = (email: string) =>
  Raw((alias) => `LOWER(${alias}) = :emailLower`, { emailLower: normalizeEmail(email) });

@Injectable()
export class UsersService {
  constructor(@InjectRepository(UserOrm) private readonly usersRepo: Repository<UserOrm>) {}

  async findById(id: string) {
    return await this.usersRepo.findOne({ where: { id } });
  }

  async findByEmail(email: string) {
    return await this.findOneByEmail(email);
  }

  async findByEmails(emails: string[]) {
    if (emails.length === 0) {
      return [];
    }

    return await this.usersRepo.find({ where: { email: In(emails) } });
  }

  async findAuthByEmail(email: string) {
    return await this.findOneByEmail(email, AUTH_SELECT);
  }

  // Exact match first (uses the index); the case-insensitive scan is only for legacy mixed-case rows.
  private async findOneByEmail(email: string, select?: typeof AUTH_SELECT) {
    const exact = await this.usersRepo.findOne({
      where: { email: normalizeEmail(email) },
      select,
      order: { createdAt: 'ASC' },
    });
    if (exact) return exact;

    return await this.usersRepo.findOne({
      where: { email: emailEqualsIgnoreCase(email) },
      select,
      order: { createdAt: 'ASC' },
    });
  }

  async create(params: CreateUserParams) {
    return await this.usersRepo.save(params);
  }

  async update(id: string, params: UpdateUserParams) {
    return this.usersRepo.save({ ...params, id });
  }

  async softDelete(id: string) {
    await this.usersRepo.softDelete(id);
  }

  /**
   * An existing UNVERIFIED account is a pending sign-up that may belong to someone else: its
   * password is dropped so whoever registered it cannot keep a way in.
   */
  async upsert(params: CreateUserParams) {
    const existingUser = await this.findByEmail(params.email);

    if (existingUser) {
      return await this.usersRepo.save({
        ...params,
        id: existingUser.id,
        ...(existingUser.verifiedAt ? {} : { passwordHash: null }),
      });
    }

    return await this.usersRepo.save(params);
  }
}
