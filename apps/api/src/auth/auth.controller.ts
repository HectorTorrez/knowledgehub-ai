import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type {
  LoginResponse,
  RefreshResponse,
  RegisterResponse,
  SessionResponse,
} from '@knowledgehub/shared-types';
import type { Request, Response } from 'express';
import { RateLimit, RateLimitGuard } from '../rate-limit/rate-limit.guard.js';
import { AuthConfig } from './auth.config.js';
import { AuthService } from './auth.service.js';
import { DemoAccountGuard } from './demo-account.guard.js';
import { EmailVerificationService } from './email-verification.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { PersonalDataService } from './personal-data.service.js';
import { clearAuthCookies, issueAuthCookies } from './auth-cookies.js';
import { REFRESH_TOKEN_COOKIE } from './cookies.js';
import { EnforceCsrfWhenBrowserAuthDisabled, SkipCsrf } from './csrf.guard.js';
import {
  deleteAccountSchema,
  type DeleteAccountInput,
} from './dto/delete-account.schema.js';
import { loginSchema, type LoginInput } from './dto/login.schema.js';
import {
  requestPasswordResetSchema,
  resetPasswordSchema,
  type RequestPasswordResetInput,
  type ResetPasswordInput,
} from './dto/password-reset.schema.js';
import { registerSchema, type RegisterInput } from './dto/register.schema.js';
import {
  resendVerificationSchema,
  verifyEmailSchema,
  type ResendVerificationInput,
  type VerifyEmailInput,
} from './dto/verify-email.schema.js';
import { SessionGuard, type AuthenticatedRequest } from './session.guard.js';
import {
  changePasswordSchema,
  type ChangePasswordInput,
} from './dto/change-password.schema.js';
import {
  updateProfileSchema,
  type UpdateProfileInput,
} from './dto/update-profile.schema.js';
import { ZodValidationPipe } from './zod-validation.pipe.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly personalData: PersonalDataService,
    private readonly verification: EmailVerificationService,
    private readonly passwordReset: PasswordResetService,
    private readonly authConfig: AuthConfig,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @SkipCsrf()
  @UseGuards(RateLimitGuard)
  @RateLimit('login', 'registerHourly')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RegisterResponse> {
    const result = await this.auth.register(body, {
      userAgent: request.get('user-agent') ?? undefined,
      ipAddress: request.ip,
    });

    issueAuthCookies(response, this.authConfig, result);

    return { user: result.user };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @SkipCsrf()
  @UseGuards(RateLimitGuard)
  @RateLimit('login', 'loginAccount')
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<LoginResponse> {
    const result = await this.auth.login(body, {
      userAgent: request.get('user-agent') ?? undefined,
      ipAddress: request.ip,
    });

    issueAuthCookies(response, this.authConfig, result);

    return { user: result.user };
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipCsrf()
  @UseGuards(RateLimitGuard)
  @RateLimit('login')
  async verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) body: VerifyEmailInput,
  ): Promise<void> {
    await this.verification.verify(body.token);
  }

  @Post('password-reset/request')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipCsrf()
  @UseGuards(RateLimitGuard)
  @RateLimit('login', 'passwordResetAccount')
  async requestPasswordReset(
    @Body(new ZodValidationPipe(requestPasswordResetSchema))
    body: RequestPasswordResetInput,
  ): Promise<void> {
    await this.passwordReset.request(body.email, body.locale);
  }

  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipCsrf()
  @UseGuards(RateLimitGuard)
  @RateLimit('login')
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordInput,
  ): Promise<void> {
    await this.passwordReset.reset(body.token, body.password);
  }

  @Post('verify-email/resend')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard, DemoAccountGuard, RateLimitGuard)
  @RateLimit('verificationEmailUser')
  async resendVerification(
    @Body(new ZodValidationPipe(resendVerificationSchema))
    body: ResendVerificationInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    if (!request.auth) {
      throw new UnauthorizedException('Authentication required');
    }

    await this.verification.resend(request.auth.userId, body.locale);
  }

  @Get('me/export')
  @UseGuards(SessionGuard, DemoAccountGuard)
  async exportPersonalData(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!request.auth) {
      throw new UnauthorizedException('Authentication required');
    }

    const data = await this.personalData.export(request.auth.userId);
    const date = new Date().toISOString().slice(0, 10);
    response.attachment(`knowledgehub-export-${date}.json`);
    return data;
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard, DemoAccountGuard)
  async deleteAccount(
    @Body(new ZodValidationPipe(deleteAccountSchema)) body: DeleteAccountInput,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    if (!request.auth) {
      throw new UnauthorizedException('Authentication required');
    }
    await this.auth.deleteAccount(request.auth.userId, body.password);
    clearAuthCookies(response, this.authConfig);
  }

  @Patch('profile')
  @UseGuards(SessionGuard, DemoAccountGuard)
  updateProfile(
    @Body(new ZodValidationPipe(updateProfileSchema))
    body: UpdateProfileInput,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = request.auth?.userId;

    if (!userId) {
      throw new UnauthorizedException('Authentication required');
    }

    return this.auth.updateProfile(userId, body);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard, DemoAccountGuard)
  async changePassword(
    @Body(new ZodValidationPipe(changePasswordSchema))
    body: ChangePasswordInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    const auth = request.auth;

    if (!auth) {
      throw new UnauthorizedException('Authentication required');
    }

    await this.auth.changePassword(auth.userId, auth.sessionId, body);
  }

  @Get('sessions')
  @UseGuards(SessionGuard, DemoAccountGuard)
  listSessions(@Req() request: AuthenticatedRequest) {
    const auth = request.auth;

    if (!auth) {
      throw new UnauthorizedException('Authentication required');
    }

    return this.auth.listSessions(auth.userId, auth.sessionId);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard, DemoAccountGuard)
  async revokeSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    const auth = request.auth;

    if (!auth) {
      throw new UnauthorizedException('Authentication required');
    }

    await this.auth.revokeSession(auth.userId, sessionId, auth.sessionId);
  }

  /**
   * Read-only check of the current cookie-backed session: returns the public
   * profile for a live session. It never rotates tokens or issues cookies.
   */
  @Get('session')
  @UseGuards(SessionGuard)
  async session(
    @Req() request: AuthenticatedRequest,
  ): Promise<SessionResponse> {
    const auth = request.auth;

    if (!auth) {
      throw new UnauthorizedException('Authentication required');
    }

    const user = await this.auth.getSessionUser(auth.userId);

    return { user };
  }

  /**
   * Rotates the refresh token carried in the refresh cookie and replaces all
   * auth cookies. The response body carries only the public profile; the new
   * tokens travel as cookies.
   */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RefreshResponse> {
    const result = await this.auth.refresh(
      readCookie(request, REFRESH_TOKEN_COOKIE),
    );

    issueAuthCookies(response, this.authConfig, result);

    return { user: result.user };
  }

  /**
   * Revokes the current device session (when the refresh cookie identifies it)
   * and clears every auth cookie. Always 204 and idempotent: logging out twice,
   * or without a usable cookie, still clears cookies and never fails. It does
   * not require an access token, so it works after the access token expires.
   */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @EnforceCsrfWhenBrowserAuthDisabled()
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(readCookie(request, REFRESH_TOKEN_COOKIE));
    clearAuthCookies(response, this.authConfig);
  }
}

function readCookie(request: Request, name: string): string | undefined {
  const value = request.cookies?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
