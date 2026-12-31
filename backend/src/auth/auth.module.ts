import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AccountController, AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmailTokenService } from './email-token.service.js';
import { RolesGuard } from './roles.guard.js';
import { TwoFactorController } from './two-factor/two-factor.controller.js';
import { TwoFactorService } from './two-factor/two-factor.service.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret) throw new Error('Thiếu biến môi trường JWT_SECRET');
        return { secret, signOptions: { expiresIn: '12h' } };
      },
    }),
    // NFR-15: mỗi IP tối đa AUTH_RATE_LIMIT request / 15 phút cho mỗi route tài khoản có ThrottlerGuard.
    // Bộ đếm trong bộ nhớ (một máy chủ, NFR-23).
    ThrottlerModule.forRootAsync({
      useFactory: () => ({
        throttlers: [{ ttl: 15 * 60 * 1000, limit: Number(process.env.AUTH_RATE_LIMIT ?? 20) }],
        errorMessage: 'Bạn thao tác quá nhiều lần. Thử lại sau ít phút.',
      }),
    }),
  ],
  controllers: [AuthController, AccountController, TwoFactorController],
  providers: [AuthService, EmailTokenService, TwoFactorService, { provide: APP_GUARD, useClass: RolesGuard }],
})
export class AuthModule {}
