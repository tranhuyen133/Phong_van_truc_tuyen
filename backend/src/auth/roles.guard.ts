import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators.js';
import type { AuthUser, JwtPayload, Role } from './role.js';

/**
 * Guard toàn cục: xác thực JWT (Bearer) rồi kiểm tra @Roles.
 * Mặc định mọi route yêu cầu đăng nhập; dùng @Public() để mở.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Chưa đăng nhập');

    let payload: JwtPayload & { iat?: number; purpose?: string };
    try {
      payload = await this.jwt.verifyAsync<JwtPayload & { iat?: number; purpose?: string }>(token);
    } catch {
      throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn');
    }
    // FR-37: token mang mục đích riêng (vé chờ 2FA) không phải token đăng nhập. Vé đã ký bằng khóa khác; đây là lớp thứ hai.
    if (payload.purpose !== undefined) throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn');
    // (vai-tro-cu) Vai trò lấy từ DB, không từ token (cách C): token cũ còn role CANDIDATE vẫn dùng được, cấp/thu hồi ADMIN có hiệu lực ngay.
    const role = await this.sessionRole(payload);
    req.user = { id: payload.sub, email: payload.email, role };

    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (required?.length && !required.includes(role)) {
      throw new ForbiddenException('Không có quyền truy cập');
    }
    return true;
  }

  /**
   * Một truy vấn mỗi request: kiểm phiên còn hiệu lực và trả vai trò hiện tại trong DB.
   * Tài khoản đã xóa → 401. Đặt lại mật khẩu = đăng xuất mọi nơi: JWT phát (iat, tính bằng giây)
   * trước giây đổi mật khẩu → 401.
   */
  private async sessionRole(payload: { sub: string; iat?: number }): Promise<Role> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { passwordChangedAt: true, role: true },
    });
    if (!user) throw new UnauthorizedException('Tài khoản không còn tồn tại');
    const changedSec = user.passwordChangedAt ? Math.floor(user.passwordChangedAt.getTime() / 1000) : null;
    if (changedSec !== null && (payload.iat ?? 0) < changedSec) {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hiệu lực. Hãy đăng nhập lại.');
    }
    return user.role;
  }
}
