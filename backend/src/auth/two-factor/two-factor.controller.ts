import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUser } from '../decorators.js';
import type { AuthUser } from '../role.js';
import { DisableTwoFactorDto, EnableTwoFactorDto } from './two-factor.dto.js';
import { TwoFactorService } from './two-factor.service.js';

/** specs/xac-thuc-2-lop: bật/tắt 2FA cho người đang đăng nhập (cả hai vai trò). */
@Controller('me/2fa')
export class TwoFactorController {
  constructor(private readonly twoFactor: TwoFactorService) {}

  @Post('setup')
  setup(@CurrentUser() user: AuthUser): Promise<{ secret: string; otpauthUrl: string }> {
    return this.twoFactor.setup(user.id);
  }

  @UseGuards(ThrottlerGuard)
  @Post('enable')
  @HttpCode(HttpStatus.OK)
  enable(@CurrentUser() user: AuthUser, @Body() dto: EnableTwoFactorDto): Promise<{ backupCodes: string[] }> {
    return this.twoFactor.enable(user.id, dto.code);
  }

  @UseGuards(ThrottlerGuard)
  @Post('disable')
  @HttpCode(HttpStatus.NO_CONTENT)
  disable(@CurrentUser() user: AuthUser, @Body() dto: DisableTwoFactorDto): Promise<void> {
    return this.twoFactor.disable(user.id, dto.password, dto.code);
  }
}
