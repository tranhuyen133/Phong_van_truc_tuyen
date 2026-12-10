import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LoginDto, RegisterDto } from './auth.dto.js';
import { resolveRole, type JwtPayload, type Role } from './role.js';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface AuthResult {
  accessToken: string;
  user: PublicUser;
}

const INVALID_CREDENTIALS = 'Email hoặc mật khẩu không đúng';
const userSelect = { id: true, email: true, name: true, memberships: { select: { role: true } } } as const;
const DUMMY_HASH: Promise<string> = argon2.hash('dummy-password-for-timing');
type UserWithMemberships = Prisma.UserGetPayload<{ select: typeof userSelect }>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /** Đăng ký công khai luôn tạo người tìm việc (không membership → CANDIDATE). */
  async register(dto: RegisterDto): Promise<AuthResult> {
    const passwordHash = await argon2.hash(dto.password);
    try {
      const user = await this.prisma.user.create({
        data: { email: dto.email, name: dto.name, passwordHash },
        select: userSelect,
      });
      return this.issue(user);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Email đã được sử dụng');
      }
      throw e;
    }
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const found = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { ...userSelect, passwordHash: true },
    });
    // Luôn chạy verify để thời gian phản hồi không lộ email có tồn tại hay không.
    const hash = found?.passwordHash ?? (await DUMMY_HASH);
    const ok = await argon2.verify(hash, dto.password);
    if (!found || !found.passwordHash || !ok) throw new UnauthorizedException(INVALID_CREDENTIALS);
    const { passwordHash: _omit, ...user } = found;
    return this.issue(user);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: userSelect });
    if (!user) throw new UnauthorizedException('Tài khoản không còn tồn tại');
    return toPublic(user);
  }

  private async issue(user: UserWithMemberships): Promise<AuthResult> {
    const pub = toPublic(user);
    const payload: JwtPayload = { sub: pub.id, email: pub.email, role: pub.role };
    return { accessToken: await this.jwt.signAsync(payload), user: pub };
  }
}

function toPublic(user: UserWithMemberships): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: resolveRole(user.memberships.map((m) => m.role)),
  };
}
