import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { IJwtPayload } from '../types/jwt.types';
import { refreshTokenExtractor } from '../helpers/token-extractor';

/**
 * Validates the refresh-token cookie. Mirrors {@link JwtStrategy}, but only the
 * refresh cookie is accepted — it never falls back to the access token or the
 * Authorization header, so this strategy guards the token-refresh endpoint
 * exclusively.
 */
@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(
    private readonly configService: ConfigService,
    private readonly usersService: UsersService
  ) {
    super({
      jwtFromRequest: refreshTokenExtractor,
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('auth.jwtSecret'),
    });
  }

  async validate(payload: IJwtPayload) {
    const user = await this.usersService.findById(payload.sub);

    if (!user || user.deletedAt) {
      throw new NotFoundException('User not found');
    }

    if (!user.verifiedAt) {
      throw new UnauthorizedException('User not verified');
    }

    return user;
  }
}
