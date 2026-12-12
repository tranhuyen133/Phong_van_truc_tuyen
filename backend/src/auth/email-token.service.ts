import { BadRequestException, Injectable } from '@nestjs/common';
import { EmailTokenPurpose } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';

const TTL_MS: Record<EmailTokenPurpose, number> = {
  VERIFY_EMAIL: 24 * 60 * 60 * 1000,
  RESET_PASSWORD: 60 * 60 * 1000,
};
/** Mỗi địa chỉ, mỗi loại: tối đa 1 email/60 giây và 5 email/giờ. */
const MIN_GAP_MS = 60 * 1000;
const MAX_PER_HOUR = 5;

export const hashToken = (raw: string) => createHash('sha256').update(raw).digest('hex');

/**
 * Token trong link email. Token gốc chỉ nằm trong email; DB giữ bản băm SHA-256
 * (lộ DB cũng không dùng được link). Mỗi token dùng một lần và có hạn.
 */
@Injectable()
export class EmailTokenService {
  constructor(private readonly prisma: PrismaService) {}

  /** Còn được gửi email loại này cho người dùng không (đếm theo các token đã tạo). */
  async canSend(userId: string, purpose: EmailTokenPurpose, now = new Date()): Promise<boolean> {
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const recent = await this.prisma.emailToken.findMany({
      where: { userId, purpose, createdAt: { gt: hourAgo } },
      select: { createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    if (recent.length >= MAX_PER_HOUR) return false;
    return !recent[0] || now.getTime() - recent[0].createdAt.getTime() >= MIN_GAP_MS;
  }

  async issue(userId: string, purpose: EmailTokenPurpose): Promise<string> {
    const raw = randomBytes(32).toString('base64url');
    await this.prisma.emailToken.create({
      data: { userId, purpose, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + TTL_MS[purpose]) },
    });
    return raw;
  }

  /**
   * Dùng token: đúng loại, chưa dùng, chưa hết hạn → đánh dấu đã dùng mọi token cùng loại của người đó
   * (dùng một link thì các link cùng loại khác hết hiệu lực) và trả userId.
   */
  async consume(raw: string, purpose: EmailTokenPurpose): Promise<string> {
    const invalid = new BadRequestException(
      purpose === 'VERIFY_EMAIL'
        ? 'Link xác minh không hợp lệ hoặc đã hết hạn. Hãy gửi lại email xác minh.'
        : 'Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Hãy yêu cầu link mới.',
    );
    if (!raw) throw invalid;
    const now = new Date();
    const token = await this.prisma.emailToken.findUnique({ where: { tokenHash: hashToken(raw) } });
    if (!token || token.purpose !== purpose || token.usedAt || token.expiresAt <= now) throw invalid;
    // Chỉ một request thắng khi bấm link hai lần cùng lúc.
    const won = await this.prisma.emailToken.updateMany({ where: { id: token.id, usedAt: null }, data: { usedAt: now } });
    if (won.count !== 1) throw invalid;
    await this.prisma.emailToken.updateMany({ where: { userId: token.userId, purpose, usedAt: null }, data: { usedAt: now } });
    return token.userId;
  }
}
