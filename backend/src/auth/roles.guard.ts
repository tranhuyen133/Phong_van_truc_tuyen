import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators.js';
import { ROLES, type AuthUser, type JwtPayload, type Role } from './role.js';

/**
 * Guard toàn cục: xác thực JWT (Bearer) rồi kiểm tra @Roles.
 * Mặc định mọi route yêu cầu đăng nhập; dùng @Public() để mở.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Chưa đăng nhập');

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn');
    }
    if (!ROLES.includes(payload.role)) throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn');
    req.user = { id: payload.sub, email: payload.email, role: payload.role };

    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (required?.length && !required.includes(payload.role)) {
      throw new ForbiddenException('Không có quyền truy cập');
    }
    return true;
  }
}
