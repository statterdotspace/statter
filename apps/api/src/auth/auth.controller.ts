import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EnumUserProvider, UserOrm } from '@statter/database';
import { extractUsernameFromEmail, isCloud, isSelfHosted, toDto } from '@statter/utils';
import { Response } from 'express';
import { UsersService } from '../users/users.service';
import { WorkspaceService } from '../workspace/workspace.service';
import { InvitationsService } from '../invitations/invitations.service';
import { AuthService } from './auth.service';
import { AuthFlowStatus } from './constants/auth-flow.constants';
import { AUTH_ROUTES } from './constants/route.constants';
import { VerificationCheck, VerificationType } from './constants/verification.constants';
import { CurrentUser } from './decorators/current-user.decorator';
import { LoginRequestDto } from './dto/request/login-request.dto';
import { RegisterDto } from './dto/request/register.dto';
import { VerifyLoginDto } from './dto/request/verify-login.dto';
import { VerifyRegistrationDto } from './dto/request/verify-registration.dto';
import { AuthChallengeResponseDto } from './dto/response/auth-challenge-response.dto';
import { AuthenticatedResponseDto } from './dto/response/authenticated-response.dto';
import { LOGIN_TWO_FACTOR_VERIFICATION_REQUIRED_EVENT } from './events/login-two-factor-verification-required.event';
import { REGISTRATION_VERIFICATION_REQUIRED_EVENT } from './events/registration-verification-required.event';
import { clearTokensCookies, setTokensCookies } from './helpers/cookie.helpers';
import { hashPassword } from './helpers/password.helpers';
import { GithubAuthGuard } from './guards/github-auth.guard';
import { GoogleAuthGuard } from './guards/google-auth';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { UserExistsGuard } from './guards/user-exists.guard';
import { RegistrationOpenGuard } from './guards/registration-open.guard';
import { isRegistrationOpen } from './lib/registration-policy';
import { VerificationCodeService } from './services/verification-code.service';
import { OAuthProfile } from './types/oauth.types';
import { UserNotExistsGuard } from './guards/user-not-exist.guard';
import { UserNotVerifiedGuard } from './guards/user-not-verified.guard';
import { InstanceSettingsProvider } from '../core/modules/instance-settings/instance-settings.provider';
import { isMailConfigured } from '../core/modules/mailer/is-mail-configured';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../core/swagger/success-response.dto';
import { AUTH_THROTTLE } from '../core/modules/throttler/throttler.constants';

@ApiTags(SWAGGER_TAGS.AUTH)
@ApiExtraModels(AuthChallengeResponseDto, AuthenticatedResponseDto)
@Controller('auth')
export class AuthController {
  frontendUrl!: string;

  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    private readonly workspaceService: WorkspaceService,
    private readonly invitationsService: InvitationsService,
    private readonly verificationCodeService: VerificationCodeService,
    private readonly configService: ConfigService,
    private readonly settings: InstanceSettingsProvider,
    private readonly eventEmitter: EventEmitter2
  ) {
    this.frontendUrl = this.configService.getOrThrow<string>('app.frontendUrl');
  }

  @UseGuards(LocalAuthGuard)
  @Throttle(AUTH_THROTTLE)
  @Post('login')
  @ApiOperation({
    summary: 'Log in with email and password',
    description:
      'Validates credentials. When two-factor is enabled, returns an OTP challenge; otherwise sets the auth cookies and returns the authenticated user.',
  })
  @ApiOkResponse({
    description: 'Authenticated, or an OTP challenge when 2FA is enabled.',
    schema: {
      oneOf: [
        { $ref: getSchemaPath(AuthenticatedResponseDto) },
        { $ref: getSchemaPath(AuthChallengeResponseDto) },
      ],
    },
  })
  async login(
    @Res({ passthrough: true }) response: Response,
    @CurrentUser() user: UserOrm,
    @Body() _dto: LoginRequestDto
  ) {
    // Self-hosted without outgoing mail cannot deliver a login code (the owner would read it from
    // the API log), so 2FA is skipped there and the password alone signs in. This lowers security
    // only for instances that have no mail configured; with mail, 2FA works as before.
    const canDeliverCodes = isCloud() || isMailConfigured(this.settings.snapshot().mail);
    if (user.isTwoFactorEnabled && canDeliverCodes) {
      await this.eventEmitter.emitAsync(LOGIN_TWO_FACTOR_VERIFICATION_REQUIRED_EVENT, {
        identifier: user.email,
        type: VerificationType.LOGIN_TWO_FACTOR,
      });

      return toDto(AuthChallengeResponseDto, {
        status: AuthFlowStatus.OTP_REQUIRED,
        identifier: user.email,
        verificationType: VerificationType.LOGIN_TWO_FACTOR,
      });
    }

    await this.setAuthCookies(response, user);

    return toDto(AuthenticatedResponseDto, { status: AuthFlowStatus.AUTHENTICATED, user });
  }

  @UseGuards(UserNotExistsGuard, UserNotVerifiedGuard)
  @Throttle(AUTH_THROTTLE)
  @Post('login/verify')
  @ApiOperation({
    summary: 'Verify a login OTP code',
    description: 'Completes a two-factor login. On success, sets the auth cookies.',
  })
  @ApiOkResponse({ type: AuthenticatedResponseDto })
  async verifyLogin(
    @Res({ passthrough: true }) response: Response,
    @Body() dto: VerifyLoginDto,
    @CurrentUser() user: UserOrm
  ) {
    const verification = await this.verificationCodeService.verify(
      dto.email,
      dto.code,
      VerificationType.LOGIN_TWO_FACTOR
    );

    if (verification !== VerificationCheck.VERIFIED) {
      throw new UnauthorizedException('Otp code is invalid or expired.');
    }

    await this.setAuthCookies(response, user);

    return toDto(AuthenticatedResponseDto, { status: AuthFlowStatus.AUTHENTICATED, user });
  }

  @UseGuards(RegistrationOpenGuard, UserExistsGuard)
  @Throttle(AUTH_THROTTLE)
  @Post('register')
  @ApiOperation({
    summary: 'Register a new account',
    description:
      'Creates an unverified user (or replaces a pending one) and sends an email verification OTP. On a self-hosted instance with no users the account becomes the administrator, is verified at once and the auth cookies are set instead.',
  })
  @ApiOkResponse({
    description: 'An OTP challenge, or the authenticated first administrator (self-hosted).',
    schema: {
      oneOf: [
        { $ref: getSchemaPath(AuthChallengeResponseDto) },
        { $ref: getSchemaPath(AuthenticatedResponseDto) },
      ],
    },
  })
  async register(@Res({ passthrough: true }) response: Response, @Body() dto: RegisterDto) {
    const params = {
      email: dto.email,
      username: extractUsernameFromEmail(dto.email),
      firstName: dto.firstName,
      lastName: dto.lastName,
      passwordHash: await hashPassword(dto.password),
      provider: EnumUserProvider.EMAIL,
      verifiedAt: null,
    };
    const pending = await this.usersService.findByEmail(dto.email);
    if (pending) {
      await this.usersService.update(pending.id, {
        username: params.username,
        firstName: params.firstName,
        lastName: params.lastName,
        passwordHash: params.passwordHash,
        provider: params.provider,
        verifiedAt: null,
      });
    } else if (isSelfHosted()) {
      const { user, isFirst } = await this.usersService.createAsFirstAdmin(params);
      if (isFirst) {
        await this.setAuthCookies(response, user);
        return toDto(AuthenticatedResponseDto, { status: AuthFlowStatus.AUTHENTICATED, user });
      }
    } else {
      await this.usersService.create(params);
    }

    await this.eventEmitter.emitAsync(REGISTRATION_VERIFICATION_REQUIRED_EVENT, {
      identifier: dto.email,
      type: VerificationType.EMAIL,
    });

    return toDto(AuthChallengeResponseDto, {
      status: AuthFlowStatus.OTP_REQUIRED,
      identifier: dto.email,
      verificationType: VerificationType.EMAIL,
    });
  }

  @UseGuards(UserNotExistsGuard)
  @Throttle(AUTH_THROTTLE)
  @Post('register/verify')
  @ApiOperation({
    summary: 'Verify a registration OTP code',
    description: 'Confirms the email, marks the user verified and sets the auth cookies.',
  })
  @ApiOkResponse({ type: AuthenticatedResponseDto })
  async verifyRegister(
    @Res({ passthrough: true }) response: Response,
    @Body() dto: VerifyRegistrationDto,
    @CurrentUser() user: UserOrm
  ) {
    const verification = await this.verificationCodeService.verify(
      dto.email,
      dto.code,
      VerificationType.EMAIL
    );

    if (verification !== VerificationCheck.VERIFIED) {
      throw new UnauthorizedException('Otp code is invalid or expired.');
    }

    const verifiedUser = await this.usersService.update(user.id, {
      verifiedAt: user.verifiedAt ?? new Date(),
    });

    await this.setAuthCookies(response, verifiedUser);

    return toDto(AuthenticatedResponseDto, {
      status: AuthFlowStatus.AUTHENTICATED,
      user: verifiedUser,
    });
  }

  @UseGuards(JwtRefreshGuard)
  @Post('refresh')
  @ApiOperation({
    summary: 'Refresh the authentication tokens',
    description:
      'Validates the refresh-token cookie, issues a fresh access/refresh pair and resets the auth cookies.',
  })
  @ApiOkResponse({ type: AuthenticatedResponseDto })
  async refresh(@Res({ passthrough: true }) response: Response, @CurrentUser() user: UserOrm) {
    await this.setAuthCookies(response, user);

    return toDto(AuthenticatedResponseDto, { status: AuthFlowStatus.AUTHENTICATED, user });
  }

  @Post('logout')
  @ApiOperation({ summary: 'Log out', description: 'Clears the authentication cookies.' })
  @ApiOkResponse({ type: SuccessResponseDto })
  logout(@Res({ passthrough: true }) response: Response) {
    clearTokensCookies(response);
    return { success: true };
  }

  @Get('google')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({
    summary: 'Start Google OAuth',
    description: 'Redirects the browser to Google for authentication.',
  })
  @ApiResponse({ status: 302, description: 'Redirect to the Google consent screen.' })
  googleLogin() {
    return { status: 'redirect' };
  }

  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({
    summary: 'Google OAuth callback',
    description: 'Upserts the user, sets auth cookies and redirects back to the frontend.',
  })
  @ApiResponse({ status: 302, description: 'Redirect back to the frontend.' })
  async googleCallback(@Res() response: Response, @CurrentUser() profile: OAuthProfile) {
    return this.completeOAuthCallback(response, profile);
  }

  @Get('github')
  @UseGuards(GithubAuthGuard)
  @ApiOperation({
    summary: 'Start GitHub OAuth',
    description: 'Redirects the browser to GitHub for authentication.',
  })
  @ApiResponse({ status: 302, description: 'Redirect to the GitHub consent screen.' })
  githubLogin() {
    return { status: 'redirect' };
  }

  @Get('github/callback')
  @UseGuards(GithubAuthGuard)
  @ApiOperation({
    summary: 'GitHub OAuth callback',
    description: 'Upserts the user, sets auth cookies and redirects back to the frontend.',
  })
  @ApiResponse({ status: 302, description: 'Redirect back to the frontend.' })
  async githubCallback(@Res() response: Response, @CurrentUser() profile: OAuthProfile) {
    return this.completeOAuthCallback(response, profile);
  }

  private async completeOAuthCallback(response: Response, profile: OAuthProfile) {
    try {
      if (!profile.email) {
        throw new ForbiddenException('The provider returned no email');
      }

      if (!(await this.canSignInWithOAuth(profile.email))) {
        throw new ForbiddenException('Registration is closed');
      }

      const params = { ...profile, verifiedAt: new Date() };
      const user = isSelfHosted()
        ? await this.usersService.upsertAsFirstAdmin(params)
        : await this.usersService.upsert(params);
      const tokens = await this.authService.issueTokens({ sub: user.id, role: user.role });
      setTokensCookies(response, tokens);
      const redirectUrl = await this.getFrontendWorkspaceUrl(user.id);

      return response.redirect(redirectUrl);
    } catch {
      clearTokensCookies(response);
      return response.redirect(
        new URL(`${AUTH_ROUTES.SIGN_IN}?error=oauth`, this.frontendUrl).toString()
      );
    }
  }

  /** OAuth must not bypass closed registration: existing users sign in, new ones follow the policy. */
  private async canSignInWithOAuth(email: string): Promise<boolean> {
    if (isCloud()) return true;
    if ((await this.usersService.findByEmail(email))?.verifiedAt) return true;

    const userCount = await this.usersService.countAll();
    return isRegistrationOpen({
      isCloud: false,
      openByConfig: this.settings.snapshot().registrationOpen,
      userCount,
      hasPendingInvite:
        userCount > 0 && (await this.invitationsService.existsPendingByEmail(email, new Date())),
    });
  }

  private async getFrontendWorkspaceUrl(userId: string): Promise<string> {
    const first = await this.workspaceService.findFirstByUserId(userId);
    if (!first?.slug) {
      return new URL(AUTH_ROUTES.CREATE_WORKSPACE, this.frontendUrl).toString();
    }
    return new URL(`/${first.slug}`, this.frontendUrl).toString();
  }

  private async setAuthCookies(response: Response, user: UserOrm) {
    const tokens = await this.authService.issueTokens({ sub: user.id, role: user.role });
    setTokensCookies(response, tokens);
  }
}
