import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { LoginAttempts } from '../login-attempts.js';
import { generateBackupCodes, hashBackupCode } from './backup-codes.js';
import { decryptSecret, encryptSecret, totpKeyFromEnv } from './secret-cipher.js';
import { generateSecret, matchStep, otpauthUrl } from './totp.js';

/** Vé chờ 2FA sống 5 phút (FR-37). */
export const TICKET_TTL_SEC = 5 * 60;
/** Sai 5 lần trong 15 phút (theo tài khoản) → khóa. */
const MAX_CODE_FAILS = 5;
const TICKET_PURPOSE = '2fa';
const ISSUER = process.env.APP_NAME?.trim() || 'Luyện phỏng vấn với AI';
const WRONG_CODE = 'Mã xác thực không đúng';
const BAD_TICKET = 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
const LOCKED = 'Bạn đã nhập sai mã quá nhiều lần. Thử lại sau 15 phút.';

interface TicketPayload {
  sub: string;
  email: string;
  purpose: string;
  iat?: number;
}

export interface TwoFactorCodes {
  code?: string;
  backupCode?: string;
}

/**
 * specs/xac-thuc-2-lop: bật/tắt 2FA, vé chờ 2FA, kiểm mã khi đăng nhập.
 * Khóa TOTP chỉ trả ra ở `setup`; không ghi khóa, mã hay vé vào log.
 */
@Injectable()
export class TwoFactorService {
  private readonly log = new Logger(TwoFactorService.name);
  private readonly key: Buffer;
  /** Ký vé bằng khóa khác khóa đăng nhập: vé không bao giờ qua được RolesGuard. */
  private readonly ticketSecret: string;
  private readonly attempts = new LoginAttempts(Date.now, MAX_CODE_FAILS);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {
    const { key, devFallback } = totpKeyFromEnv(process.env);
    this.key = key;
    if (devFallback) this.log.warn('TOTP_ENC_KEY chưa đặt: dùng khóa mã hóa 2FA chỉ dành cho dev');
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) throw new Error('Thiếu biến môi trường JWT_SECRET');
    this.ticketSecret = createHash('sha256').update(`${jwtSecret}:ve-2fa`).digest('hex');
  }

  /** Tạo khóa mới (đang bật dở). Đã bật → 409. Gọi lại khi đang bật dở → thay khóa. */
  async setup(userId: string): Promise<{ secret: string; otpauthUrl: string }> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, totpEnabledAt: true } });
    if (user.totpEnabledAt) throw new ConflictException('Xác thực 2 lớp đang bật');
    const secret = generateSecret();
    // Điều kiện totpEnabledAt null trong UPDATE: hai yêu cầu cùng lúc không ghi đè khóa của 2FA vừa bật.
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, totpEnabledAt: null },
      data: { totpSecretEnc: encryptSecret(this.key, secret), totpLastStep: null },
    });
    if (count === 0) throw new ConflictException('Xác thực 2 lớp đang bật');
    return { secret, otpauthUrl: otpauthUrl(secret, user.email, ISSUER) };
  }

  /** Xác nhận mã của khóa đang bật dở → bật, trả 10 mã dự phòng (hiện một lần). */
  async enable(userId: string, code: string): Promise<{ backupCodes: string[] }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { totpSecretEnc: true, totpEnabledAt: true },
    });
    if (user.totpEnabledAt) throw new ConflictException('Xác thực 2 lớp đang bật');
    if (!user.totpSecretEnc) throw new BadRequestException('Hãy bắt đầu lại bước quét mã QR');
    this.assertNotLocked(userId);
    const step = matchStep(decryptSecret(this.key, user.totpSecretEnc), code, Date.now(), null);
    if (step === null) {
      this.attempts.fail(userId);
      throw new BadRequestException(WRONG_CODE);
    }
    this.attempts.clear(userId);
    const backupCodes = generateBackupCodes();
    await this.prisma.$transaction(async (tx) => {
      // Khóa vừa bị thay (setup lần nữa) hoặc 2FA vừa bật ở yêu cầu khác → ném lỗi, cả giao dịch hoàn tác.
      const { count } = await tx.user.updateMany({
        where: { id: userId, totpEnabledAt: null, totpSecretEnc: user.totpSecretEnc },
        data: { totpEnabledAt: new Date(), totpLastStep: step },
      });
      if (count === 0) throw new ConflictException('Khóa đã thay đổi. Hãy quét lại mã QR.');
      await tx.totpBackupCode.deleteMany({ where: { userId } });
      await tx.totpBackupCode.createMany({ data: backupCodes.map((c) => ({ userId, codeHash: hashBackupCode(c) })) });
    });
    return { backupCodes };
  }

  /** Tắt: đúng mật khẩu và đúng mã (6 số hoặc mã dự phòng). Sai → 401. Chưa bật → 400. */
  async disable(userId: string, password: string, code: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true, totpEnabledAt: true },
    });
    if (!user.totpEnabledAt) throw new BadRequestException('Xác thực 2 lớp đang tắt');
    const ok = user.passwordHash ? await argon2.verify(user.passwordHash, password).catch(() => false) : false;
    if (!ok) throw new UnauthorizedException('Mật khẩu không đúng');
    const isTotp = /^\s*\d{6}\s*$/.test(code);
    await this.verifySecondFactor(userId, isTotp ? { code } : { backupCode: code });
    await this.prisma.$transaction([
      this.prisma.totpBackupCode.deleteMany({ where: { userId } }),
      this.prisma.user.update({ where: { id: userId }, data: { totpSecretEnc: null, totpEnabledAt: null, totpLastStep: null } }),
    ]);
  }

  /** `ttlSec` âm chỉ dùng trong test (vé đã hết hạn). */
  issueTicket(userId: string, email: string, ttlSec = TICKET_TTL_SEC): Promise<string> {
    const payload: TicketPayload = { sub: userId, email, purpose: TICKET_PURPOSE };
    return this.jwt.signAsync(payload, { secret: this.ticketSecret, expiresIn: ttlSec });
  }

  /** Kiểm vé và mã; đúng → id người dùng. */
  async verifyLogin(ticket: string, codes: TwoFactorCodes): Promise<string> {
    if (Boolean(codes.code) === Boolean(codes.backupCode)) {
      throw new BadRequestException('Nhập mã 6 số hoặc mã dự phòng');
    }
    let payload: TicketPayload;
    try {
      payload = await this.jwt.verifyAsync<TicketPayload>(ticket, { secret: this.ticketSecret });
    } catch {
      throw new UnauthorizedException(BAD_TICKET);
    }
    if (payload.purpose !== TICKET_PURPOSE) throw new UnauthorizedException(BAD_TICKET);
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { passwordChangedAt: true, totpEnabledAt: true },
    });
    // Đổi/đặt lại mật khẩu sau khi phát vé → vé hết hiệu lực (giống RolesGuard với JWT).
    const changedSec = user?.passwordChangedAt ? Math.floor(user.passwordChangedAt.getTime() / 1000) : null;
    if (!user || !user.totpEnabledAt || (changedSec !== null && (payload.iat ?? 0) < changedSec)) {
      throw new UnauthorizedException(BAD_TICKET);
    }
    await this.verifySecondFactor(payload.sub, codes);
    return payload.sub;
  }

  /** Một trong hai loại mã. Sai → 401 và đếm; quá 5 lần trong 15 phút → 429. */
  private async verifySecondFactor(userId: string, codes: TwoFactorCodes): Promise<void> {
    this.assertNotLocked(userId);
    const ok = codes.code !== undefined ? await this.useTotp(userId, codes.code) : await this.useBackupCode(userId, codes.backupCode ?? '');
    if (!ok) {
      this.attempts.fail(userId);
      throw new UnauthorizedException(WRONG_CODE);
    }
    this.attempts.clear(userId);
  }

  private assertNotLocked(userId: string): void {
    if (this.attempts.isLocked(userId)) throw new HttpException(LOCKED, HttpStatus.TOO_MANY_REQUESTS);
  }

  /** Ghi chu kỳ vừa dùng bằng UPDATE có điều kiện: hai yêu cầu cùng mã cùng lúc thì chỉ một yêu cầu qua. */
  private async useTotp(userId: string, code: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { totpSecretEnc: true, totpLastStep: true } });
    if (!user?.totpSecretEnc) return false;
    const step = matchStep(decryptSecret(this.key, user.totpSecretEnc), code, Date.now(), user.totpLastStep);
    if (step === null) return false;
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
      data: { totpLastStep: step },
    });
    return count === 1;
  }

  private async useBackupCode(userId: string, code: string): Promise<boolean> {
    const { count } = await this.prisma.totpBackupCode.updateMany({
      where: { userId, codeHash: hashBackupCode(code), usedAt: null },
      data: { usedAt: new Date() },
    });
    return count === 1;
  }
}
