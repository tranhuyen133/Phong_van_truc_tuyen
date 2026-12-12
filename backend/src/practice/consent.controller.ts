import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Nghị định 13: ghi lại lúc người dùng đồng ý cho gửi câu trả lời tới nhà cung cấp AI để chấm. */
@Controller('me')
export class ConsentController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('consent')
  @HttpCode(HttpStatus.OK)
  async consent(@CurrentUser() user: AuthUser): Promise<{ dataConsentAt: Date }> {
    const saved = await this.prisma.user.update({
      where: { id: user.id },
      data: { dataConsentAt: new Date() },
      select: { dataConsentAt: true },
    });
    return { dataConsentAt: saved.dataConsentAt ?? new Date() };
  }
}
