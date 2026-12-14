import { EnumUserProvider, EnumUserRole } from '@statter/database';

export interface CreateUserParams {
  email: string;
  username: string;
  firstName: string;
  lastName?: string | null;
  provider: EnumUserProvider;
  avatarUrl?: string | null;
  passwordHash?: string | null;
  verifiedAt?: Date | null;
  isTwoFactorEnabled?: boolean;
  timezone?: string;
  role?: EnumUserRole;
}

export interface UpdateUserParams {
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string | null;
  provider?: EnumUserProvider;
  avatarUrl?: string | null;
  verifiedAt?: Date | null;
  isTwoFactorEnabled?: boolean;
  passwordHash?: string | null;
  timezone?: string;
  role?: EnumUserRole;
}
