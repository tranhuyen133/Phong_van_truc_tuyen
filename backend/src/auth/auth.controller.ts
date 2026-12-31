import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Ip, Patch, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  ChangePasswordDto,
  EmailOnlyDto,
  LoginDto,
  PasswordDto,
  RegisterDto,
  ResetPasswordDto,
  TokenDto,
  UpdateProfileDto,
} from './auth.dto.js';
import { AuthService, type AuthResult, type PublicUser, type TwoFactorChallenge } from './auth.service.js';
import { CurrentUser, Public } from './decorators.js';
import type { AuthUser } from './role.js';
import { LoginTwoFactorDto } from './two-factor/two-factor.dto.js';

/** Các route có ThrottlerGuard: giới hạn số request mỗi IP (NFR-15, cấu hình ở AuthModule). */
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('register')
  register(@Body() dto: RegisterDto): Promise<AuthResult> {
    return this.auth.register(dto);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto, @Ip() ip: string): Promise<AuthResult | TwoFactorChallenge> {
    return this.auth.login(dto, ip);
  }

  /** FR-37: bước 2 của đăng nhập khi đã bật 2FA. */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login/2fa')
  @HttpCode(HttpStatus.OK)
  loginTwoFactor(@Body() dto: LoginTwoFactorDto): Promise<AuthResult> {
    return this.auth.loginTwoFactor(dto.ticket, { code: dto.code, backupCode: dto.backupCode });
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<PublicUser> {
    return this.auth.me(user.id);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  verifyEmail(@Body() dto: TokenDto): Promise<{ email: string }> {
    return this.auth.verifyEmail(dto.token);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('resend-verification')
  @HttpCode(HttpStatus.NO_CONTENT)
  resendVerification(@Body() dto: EmailOnlyDto): Promise<void> {
    return this.auth.resendVerification(dto.email);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  forgotPassword(@Body() dto: EmailOnlyDto): Promise<void> {
    return this.auth.forgotPassword(dto.email);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    return this.auth.resetPassword(dto.token, dto.password);
  }
}

/** FR-22: DELETE /me (cùng tiền tố /me với ConsentController của module luyện tập). */
@Controller('me')
export class AccountController {
  constructor(private readonly auth: AuthService) {}

  @UseGuards(ThrottlerGuard)
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAccount(@CurrentUser() user: AuthUser, @Body() dto: PasswordDto): Promise<void> {
    return this.auth.deleteAccount(user.id, dto.password);
  }

  /** spec ho-so-mat-khau: sửa họ tên. */
  @Patch()
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto): Promise<PublicUser> {
    return this.auth.updateProfile(user.id, dto.name);
  }

  /** spec ho-so-mat-khau: đổi mật khẩu, trả token mới; token cũ (thiết bị khác) hết hiệu lực. Giới hạn tần suất chống dò. */
  @UseGuards(ThrottlerGuard)
  @Post('password')
  @HttpCode(HttpStatus.OK)
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto): Promise<{ accessToken: string }> {
    return this.auth.changePassword(user.id, dto.currentPassword, dto.newPassword);
  }
}
