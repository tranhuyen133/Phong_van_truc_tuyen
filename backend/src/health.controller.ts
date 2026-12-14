import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service.js';
import { Public } from './auth/decorators.js';

/**
 * Kiểm tra sống, công khai (SRS 9.3, spec don-dep-huong-cu). Không trả số người dùng (lộ quy mô, tốn count mỗi lần giám sát gọi).
 * DB lỗi → 503 với thông báo cố định, không trả lỗi gốc của Prisma (có thể chứa địa chỉ máy chủ DB).
 */
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check(): Promise<{ status: 'ok'; db: 'connected' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new HttpException(
        { statusCode: HttpStatus.SERVICE_UNAVAILABLE, message: 'DB không kết nối được' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return { status: 'ok', db: 'connected' };
  }
}
