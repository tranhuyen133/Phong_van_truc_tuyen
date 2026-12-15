import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { PaymentOrder, PaymentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider.js';

export const PRO_PLAN = 'PRO_30';
/** Spec goi-tra-phi: link thanh toán hết hạn sau 15 phút. */
const LINK_TTL_SECONDS = 15 * 60;
/** Spec goi-tra-phi: tối đa 5 đơn/giờ/người (chống spam gọi payOS). */
const ORDERS_PER_HOUR = 5;

export interface PlanDto {
  code: string;
  name: string;
  priceVnd: number;
  days: number;
  dailyLimit: number;
}

export interface OrderDto {
  orderCode: number;
  planCode: string;
  amountVnd: number;
  status: PaymentStatus;
  paidAt: string | null;
  createdAt: string;
}

export interface OrderStatusDto {
  orderCode: number;
  planCode: string;
  amountVnd: number;
  status: PaymentStatus;
  paidAt: string | null;
  /** Hạn Pro của chủ đơn (để trang kết quả báo "Pro đến ngày …"). */
  proUntil: string | null;
}

/** `order_code` gửi payOS: số dương < 1e12 (an toàn với số JS). Trùng (rất hiếm) thì thử lại. */
function newOrderCode(): bigint {
  const seconds = Math.floor(Date.now() / 1000) % 1_000_000_000;
  return BigInt(seconds * 1000 + Math.floor(Math.random() * 1000));
}

/** Mã đơn từ URL: chỉ chữ số, trong khoảng an toàn; sai → null (route trả 404). */
export function parseOrderCode(raw: string): bigint | null {
  if (!/^\d{1,15}$/.test(raw)) return null;
  const n = Number(raw);
  return n > 0 && Number.isSafeInteger(n) ? BigInt(n) : null;
}

/** Spec goi-tra-phi: gói đang hiệu lực, hạn mức ngày theo gói, đơn thanh toán payOS. */
@Injectable()
export class BillingService {
  private readonly log = new Logger(BillingService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  /** Lượt miễn phí: FR-05, cấu hình bằng biến môi trường. */
  private get freeDailyLimit(): number {
    return Number(process.env.PRACTICE_DAILY_LIMIT ?? 3);
  }

  private get appUrl(): string {
    return (process.env.APP_URL?.trim() || 'http://localhost:3000').replace(/\/$/, '');
  }

  /** Pro còn hiệu lực khi pro_until > bây giờ. */
  isPro(proUntil: Date | null, now = new Date()): boolean {
    return proUntil !== null && proUntil.getTime() > now.getTime();
  }

  /** Hạn mức ngày lúc gọi: Pro → `plans.daily_limit` của PRO_30 (dữ liệu cấu hình), ngược lại lượt miễn phí. */
  async dailyLimitFor(userId: string): Promise<number> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { proUntil: true } });
    if (!user || !this.isPro(user.proUntil)) return this.freeDailyLimit;
    const plan = await this.prisma.plan.findUnique({ where: { code: PRO_PLAN }, select: { dailyLimit: true } });
    return plan?.dailyLimit ?? this.freeDailyLimit;
  }

  async plans(): Promise<{ purchasable: boolean; plans: PlanDto[] }> {
    const rows = await this.prisma.plan.findMany({ where: { active: true }, orderBy: { priceVnd: 'asc' } });
    return {
      purchasable: this.provider.purchasable,
      plans: rows.map((p) => ({
        code: p.code,
        name: p.name,
        priceVnd: p.priceVnd,
        days: p.days,
        dailyLimit: p.dailyLimit ?? this.freeDailyLimit,
      })),
    };
  }

  private orderDto(o: PaymentOrder): OrderDto {
    return {
      orderCode: Number(o.orderCode),
      planCode: o.planCode,
      amountVnd: o.amountVnd,
      status: o.status,
      paidAt: o.paidAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
    };
  }

  async me(userId: string): Promise<{ plan: string; proUntil: string | null; orders: OrderDto[] }> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { proUntil: true } });
    const orders = await this.prisma.paymentOrder.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 });
    const pro = this.isPro(user.proUntil);
    return {
      plan: pro ? PRO_PLAN : 'FREE',
      proUntil: pro ? user.proUntil!.toISOString() : null,
      orders: orders.map((o) => this.orderDto(o)),
    };
  }

  async createOrder(userId: string, planCode: string): Promise<OrderDto & { checkoutUrl: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { emailVerifiedAt: true } });
    if (!user?.emailVerifiedAt) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Bạn cần xác minh email trước khi mua gói.',
      });
    }
    const plan = await this.prisma.plan.findUnique({ where: { code: planCode } });
    if (!plan || !plan.active || plan.priceVnd <= 0 || plan.days <= 0) throw new BadRequestException('Gói không hợp lệ.');
    if (!this.provider.purchasable) throw new ServiceUnavailableException('Chưa mở bán gói Pro.');
    // Đếm rồi tạo không nguyên tử: hai yêu cầu cùng lúc có thể lọt đơn thứ 6. Chấp nhận (giới hạn chống spam, không phải tiền).
    const recent = await this.prisma.paymentOrder.count({
      where: { userId, createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    if (recent >= ORDERS_PER_HOUR) {
      throw new HttpException('Bạn đã tạo quá nhiều đơn trong một giờ. Thử lại sau nhé.', HttpStatus.TOO_MANY_REQUESTS);
    }

    let order: PaymentOrder | null = null;
    for (let i = 0; i < 3 && !order; i++) {
      try {
        order = await this.prisma.paymentOrder.create({
          data: { orderCode: newOrderCode(), userId, planCode: plan.code, amountVnd: plan.priceVnd },
        });
      } catch (e) {
        if ((e as { code?: string }).code !== 'P2002') throw e;
      }
    }
    if (!order) throw new ServiceUnavailableException('Không tạo được đơn, bạn thử lại.');

    const code = Number(order.orderCode);
    const back = `${this.appUrl}/goi/ket-qua?ma=${code}`;
    try {
      const link = await this.provider.createLink({
        orderCode: code,
        amount: order.amountVnd,
        description: `PRO${String(code).slice(-6)}`,
        returnUrl: back,
        cancelUrl: `${back}&huy=1`,
        expiredAt: Math.floor(Date.now() / 1000) + LINK_TTL_SECONDS,
      });
      const saved = await this.prisma.paymentOrder.update({
        where: { id: order.id },
        data: { paymentLinkId: link.paymentLinkId, checkoutUrl: link.checkoutUrl },
      });
      return { ...this.orderDto(saved), checkoutUrl: link.checkoutUrl };
    } catch (e) {
      await this.prisma.paymentOrder.update({ where: { id: order.id }, data: { status: 'FAILED' } });
      throw e;
    }
  }

  private async ownOrder(userId: string, raw: string): Promise<PaymentOrder> {
    const orderCode = parseOrderCode(raw);
    const order = orderCode === null ? null : await this.prisma.paymentOrder.findUnique({ where: { orderCode } });
    if (!order || order.userId !== userId) throw new NotFoundException('Không tìm thấy đơn.');
    return order;
  }

  private async statusDto(userId: string, o: PaymentOrder): Promise<OrderStatusDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { proUntil: true } });
    const pro = user ? this.isPro(user.proUntil) : false;
    return {
      orderCode: Number(o.orderCode),
      planCode: o.planCode,
      amountVnd: o.amountVnd,
      status: o.status,
      paidAt: o.paidAt?.toISOString() ?? null,
      proUntil: pro ? user!.proUntil!.toISOString() : null,
    };
  }

  async order(userId: string, raw: string): Promise<OrderStatusDto> {
    return this.statusDto(userId, await this.ownOrder(userId, raw));
  }

  /** Chỉ đơn PENDING mới thành CANCELLED (đơn đã trả giữ nguyên). Hủy link phía payOS là phụ, lỗi không chặn. */
  async cancel(userId: string, raw: string): Promise<OrderStatusDto> {
    const order = await this.ownOrder(userId, raw);
    const changed = await this.prisma.paymentOrder.updateMany({
      where: { id: order.id, status: 'PENDING' },
      data: { status: 'CANCELLED' },
    });
    if (changed.count > 0) await this.provider.cancelLink(Number(order.orderCode));
    const now = await this.prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } });
    return this.statusDto(userId, now);
  }
}
