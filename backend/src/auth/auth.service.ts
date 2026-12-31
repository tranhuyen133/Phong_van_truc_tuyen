import { BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import argon2 from 'argon2';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LoginDto, RegisterDto } from './auth.dto.js';
import { EmailTokenService } from './email-token.service.js';
import { LoginAttempts } from './login-attempts.js';
import type { JwtPayload, Role } from './role.js';
import { TwoFactorService, type TwoFactorCodes } from './two-factor/two-factor.service.js';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  emailVerified: boolean;
  /** FR-37: đã bật xác thực 2 lớp. */
  twoFactorEnabled: boolean;
}

export interface AuthResult {
  accessToken: string;
  user: PublicUser;
}

/** specs/xac-thuc-2-lop: mật khẩu đúng nhưng còn bước 2. Không có accessToken. */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
  ticket: string;
  email: string;
}

const INVALID_CREDENTIALS = 'Email hoặc mật khẩu không đúng';
const ADMIN_CANNOT_SELF_DELETE = 'Tài khoản quản trị không tự xóa được. Hãy chuyển quyền quản trị cho tài khoản khác trước.';
const userSelect = {
  id: true,
  email: true,
  name: true,
  emailVerifiedAt: true,
  role: true,
  totpEnabledAt: true,
} as const;
const DUMMY_HASH: Promise<string> = argon2.hash('dummy-password-for-timing');
type SelectedUser = Prisma.UserGetPayload<{ select: typeof userSelect }>;

/** Hash hỏng/không phải argon2 → coi như sai mật khẩu (401), không để lọt thành lỗi 500. */
const verifyPassword = (hash: string, password: string) => argon2.verify(hash, password).catch(() => false);

@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);
  private readonly attempts = new LoginAttempts();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly tokens: EmailTokenService,
    private readonly mail: MailService,
    private readonly twoFactor: TwoFactorService,
  ) {}

  /** Đăng ký công khai luôn tạo người tìm việc (users.role mặc định JOB_SEEKER), rồi gửi email xác minh. */
  async register(dto: RegisterDto): Promise<AuthResult> {
    const passwordHash = await argon2.hash(dto.password);
    let user: SelectedUser;
    try {
      user = await this.prisma.user.create({
        data: { email: dto.email, name: dto.name, passwordHash, ageConfirmedAt: new Date() },
        select: userSelect,
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Email đã được sử dụng');
      }
      throw e;
    }
    // Gửi email lỗi không làm hỏng đăng ký: người dùng bấm "Gửi lại" sau.
    await this.sendVerification(user.id, user.email, user.name);
    return this.issue(user);
  }

  async login(dto: LoginDto, ip = ''): Promise<AuthResult | TwoFactorChallenge> {
    const key = `${dto.email}|${ip}`;
    if (this.attempts.isLocked(key)) {
      throw new HttpException('Bạn đã nhập sai quá nhiều lần. Thử lại sau 15 phút.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const found = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { ...userSelect, passwordHash: true },
    });
    // Luôn chạy verify để thời gian phản hồi không lộ email có tồn tại hay không.
    const hash = found?.passwordHash ?? (await DUMMY_HASH);
    const ok = await verifyPassword(hash, dto.password);
    if (!found || !found.passwordHash || !ok) {
      this.attempts.fail(key);
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    this.attempts.clear(key);
    const { passwordHash: _omit, ...user } = found;
    // FR-37: đã bật 2FA thì chỉ phát vé chờ 2FA (5 phút), chưa phát JWT.
    if (user.totpEnabledAt) {
      return { twoFactorRequired: true, ticket: await this.twoFactor.issueTicket(user.id, user.email), email: user.email };
    }
    return this.issue(user);
  }

  /** FR-37 bước 2: vé + mã đúng → JWT. */
  async loginTwoFactor(ticket: string, codes: TwoFactorCodes): Promise<AuthResult> {
    const userId = await this.twoFactor.verifyLogin(ticket, codes);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: userSelect });
    return this.issue(user);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: userSelect });
    if (!user) throw new UnauthorizedException('Tài khoản không còn tồn tại');
    return toPublic(user);
  }

  async verifyEmail(token: string): Promise<{ email: string }> {
    const userId = await this.tokens.consume(token, 'VERIFY_EMAIL');
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, emailVerifiedAt: true } });
    if (!user.emailVerifiedAt) await this.prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
    return { email: user.email };
  }

  /** Không lộ email nào đã đăng ký: email lạ hoặc đã xác minh đều im lặng. Gửi quá nhanh → 429. */
  async resendVerification(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true, name: true, emailVerifiedAt: true } });
    if (!user || user.emailVerifiedAt) return;
    if (!(await this.tokens.canSend(user.id, 'VERIFY_EMAIL'))) {
      throw new HttpException('Bạn vừa yêu cầu gửi email. Đợi 1 phút rồi thử lại.', HttpStatus.TOO_MANY_REQUESTS);
    }
    await this.sendVerification(user.id, email, user.name);
  }

  /** Luôn trả về như nhau (kể cả khi gửi quá nhanh) để không lộ email có tài khoản hay không. */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true, name: true } });
    if (!user || !(await this.tokens.canSend(user.id, 'RESET_PASSWORD'))) return;
    const raw = await this.tokens.issue(user.id, 'RESET_PASSWORD');
    await this.mail.sendResetPassword(email, user.name, raw).catch((e: unknown) => this.mailFailed('đặt lại mật khẩu', e));
  }

  /** Đặt mật khẩu mới, đăng xuất mọi nơi (JWT phát trước password_changed_at bị guard từ chối). */
  async resetPassword(token: string, password: string): Promise<void> {
    const userId = await this.tokens.consume(token, 'RESET_PASSWORD');
    const passwordHash = await argon2.hash(password);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash, passwordChangedAt: new Date() } });
  }

  /** FR-22: xóa thật tài khoản và mọi dữ liệu luyện tập; ai_usage giữ lại ẩn danh. */
  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true, passwordHash: true, role: true } });
    // Chặn trước khi kiểm mật khẩu: hệ thống không được mất quản trị viên (spec don-dep-huong-cu). Không xóa gì.
    if (user?.role === 'ADMIN') throw new ForbiddenException(ADMIN_CANNOT_SELF_DELETE);
    const ok = user?.passwordHash ? await verifyPassword(user.passwordHash, password) : false;
    if (!user || !ok) throw new UnauthorizedException('Mật khẩu không đúng');
    await this.prisma.$transaction([
      this.prisma.aiUsage.updateMany({ where: { userId }, data: { userId: null, sessionId: null } }),
      // Lời mời làm phỏng vấn viên gắn với email, không gắn với tài khoản, nên phải xóa riêng.
      this.prisma.memberInvite.deleteMany({ where: { email: user.email } }),
      // Buổi, lượt, nhận xét, token email, hạn mức ngày xóa theo (onDelete: Cascade).
      this.prisma.user.delete({ where: { id: userId } }),
    ]);
  }

  /** spec ho-so-mat-khau: sửa họ tên (DTO đã cắt khoảng trắng, 1–120 ký tự). */
  async updateProfile(userId: string, name: string): Promise<PublicUser> {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { name }, select: userSelect });
    return toPublic(user);
  }

  /**
   * spec ho-so-mat-khau: đổi mật khẩu, đăng xuất mọi nơi khác. Ghi `passwordChangedAt` TRƯỚC khi ký token mới: guard từ chối
   * token có `iat < floor(passwordChangedAt / 1000)`, nên token cũ hết hiệu lực còn token mới thì không.
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<{ accessToken: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { ...userSelect, passwordHash: true } });
    const ok = user?.passwordHash ? await verifyPassword(user.passwordHash, currentPassword) : false;
    if (!user || !ok) throw new UnauthorizedException('Mật khẩu hiện tại không đúng');
    if (newPassword === currentPassword) throw new BadRequestException('Mật khẩu mới phải khác mật khẩu hiện tại');
    const passwordHash = await argon2.hash(newPassword);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash, passwordChangedAt: now } }),
      // Link đặt lại mật khẩu gửi trước đó không được đổi lại mật khẩu sau lần đổi này.
      this.prisma.emailToken.updateMany({
        where: { userId, purpose: 'RESET_PASSWORD', usedAt: null },
        data: { usedAt: now },
      }),
    ]);
    const { accessToken } = await this.issue(user);
    return { accessToken };
  }

  private async sendVerification(userId: string, email: string, name: string): Promise<void> {
    const raw = await this.tokens.issue(userId, 'VERIFY_EMAIL');
    await this.mail.sendVerifyEmail(email, name, raw).catch((e: unknown) => this.mailFailed('xác minh', e));
  }

  /** Ghi log lỗi gửi thư, không ghi token hay nội dung thư. */
  private mailFailed(kind: string, e: unknown): void {
    this.log.error(`Gửi email ${kind} thất bại: ${e instanceof Error ? e.message : String(e)}`);
  }

  /** Token chỉ mang định danh; vai trò do RolesGuard đọc từ DB ở mỗi request. */
  private async issue(user: SelectedUser): Promise<AuthResult> {
    const pub = toPublic(user);
    const payload: JwtPayload = { sub: pub.id, email: pub.email };
    return { accessToken: await this.jwt.signAsync(payload), user: pub };
  }
}

function toPublic(user: SelectedUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    emailVerified: user.emailVerifiedAt !== null,
    twoFactorEnabled: user.totpEnabledAt !== null,
  };
}
