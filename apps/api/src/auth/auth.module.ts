import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { UsersModule } from '../users/users.module';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { LocalStrategy } from './strategies/local.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtRefreshStrategy } from './strategies/jwt-refresh.strategy';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { UserExistsGuard } from './guards/user-exists.guard';
import { RegistrationOpenGuard } from './guards/registration-open.guard';
import { RolesGuard } from './guards/roles.guard';
import { WorkspaceModule } from '../workspace/workspace.module';
import { VerificationCodeService } from './services/verification-code.service';
import { AuthListener } from './listeners/auth.listener';
import { OAuthStrategyRegistry } from './strategies/oauth-strategy.registry';
import { InvitationsModule } from '../invitations/invitations.module';

@Module({
  imports: [
    PassportModule.register({ session: false }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('auth.jwtSecret'),
      }),
    }),
    UsersModule,
    WorkspaceModule,
    InvitationsModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    LocalAuthGuard,
    LocalStrategy,
    JwtStrategy,
    JwtRefreshStrategy,
    JwtRefreshGuard,
    UserExistsGuard,
    RegistrationOpenGuard,
    RolesGuard,
    OAuthStrategyRegistry,
    VerificationCodeService,
    AuthListener,
    // GitlabOAuthStrategy
  ],
  exports: [AuthService, VerificationCodeService],
})
export class AuthModule {}
