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
import { nextMonthKey, vnDay } from '../common/vn-time.js';
import { requiresProductionConfig } from '../config/env-check.js';
import { MailService } from '../mail/mail.service.js';
import { notificationWrite, notifyMany } from '../notifications/notifications.service.js';
import { CV_AI_FREE_DAILY, CV_AI_PRO_DAILY, CV_REWRITE_FREE_DAILY, CV_REWRITE_PRO_DAILY } from '../common/cv-limits.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { recordAdminAction } from '../audit/audit-log.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider.js';

export const PRO_PLAN = 'PRO_30';
/** Spec goi-tra-phi: link thanh toán hết hạn sau 15 phút. */
const LINK_TTL_SECONDS = 15 * 60;
/** Spec goi-tra-phi: tối đa 5 đơn/giờ/người (chống spam gọi payOS). */
const ORDERS_PER_HOUR = 5;
/** Nhắc khi Pro còn ≤ 3 ngày (việc định kỳ chạy mỗi ngày nên mỗi mốc hết hạn nhắc một lần). */
const REMIND_BEFORE_MS = 3 * 24 * 60 * 60 * 1000;
/** FR-43: báo "Pro đã hết hạn" cho mốc hết hạn trong 7 ngày qua (job lỡ vài ngày vẫn báo, mốc cũ hơn thì thôi). */
const EXPIRED_NOTICE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
/** Tháng sớm nhất xem được ở trang quản trị. */
const FIRST_MONTH = '2026-01';

export interface AdminOrdersDto {
  month: string;
  revenueVnd: number;
  paidCount: number;
  orders: Array<{
    orderCode: number;
    planCode: string;
    amountVnd: number;
    status: PaymentStatus;
    createdAt: string;
    paidAt: string | null;
  }>;
}

export interface PlanDto {
  code: string;
  name: string;
  priceVnd: number;
  days: number;
  dailyLimit: number;
  /** Lượt chấm CV và tạo thư mỗi ngày (dùng chung). */
  cvAiDaily: number;
  /** Lượt viết lại một đoạn thư mỗi ngày. */
  cvRewriteDaily: number;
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
    private readonly mail: MailService,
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
        cvAiDaily: p.code === PRO_PLAN ? CV_AI_PRO_DAILY : CV_AI_FREE_DAILY,
        cvRewriteDaily: p.code === PRO_PLAN ? CV_REWRITE_PRO_DAILY : CV_REWRITE_FREE_DAILY,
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

  /**
   * Webhook payOS. Chữ ký sai → 400 (payOS sẽ gửi lại; kẻ giả mạo không bật được Pro). Còn lại luôn 200 để payOS không gửi lại
   * mãi: mã đơn lạ (gồm payload thử khi đăng ký webhook) và giao dịch không thành công chỉ ghi log.
   */
  async handleWebhook(body: unknown): Promise<void> {
    const data = this.provider.verifyWebhook(body);
    if (!data) throw new BadRequestException('Chữ ký webhook không hợp lệ.');
    if (data.code !== undefined && data.code !== '00') {
      this.log.warn(`Webhook payOS báo giao dịch không thành công cho đơn ${data.orderCode} (code ${data.code})`);
      return;
    }
    const code = parseOrderCode(String(data.orderCode));
    const order = code === null ? null : await this.prisma.paymentOrder.findUnique({ where: { orderCode: code } });
    if (!order) {
      this.log.warn(`Webhook payOS cho đơn không có: ${data.orderCode}`);
      return;
    }
    if (data.amount !== order.amountVnd) {
      await this.markMismatch(order, data.amount);
      return;
    }
    await this.applyPaid(order);
  }

  private async markMismatch(order: PaymentOrder, paidVnd: number): Promise<void> {
    const changed = await this.prisma.paymentOrder.updateMany({
      where: { id: order.id, status: { notIn: ['PAID', 'AMOUNT_MISMATCH'] } },
      data: { status: 'AMOUNT_MISMATCH' },
    });
    if (changed.count === 0) return;
    this.log.error(`Đơn ${order.orderCode} lệch số tiền: nhận ${paidVnd}, giá ${order.amountVnd}`);
    const admin = process.env.ADMIN_ALERT_EMAIL?.trim();
    if (admin) {
      void this.mail
        .sendPaymentMismatch(admin, { orderCode: Number(order.orderCode), expectedVnd: order.amountVnd, paidVnd })
        .catch((e: unknown) => this.log.error(`Không gửi được email lệch tiền: ${String(e)}`));
    }
  }

  /**
   * Đánh dấu PAID và cộng ngày Pro trong một transaction. Câu UPDATE có điều kiện `status <> 'PAID'` khóa dòng đơn: webhook
   * đến cùng lúc thì transaction sau chờ, rồi thấy đơn đã PAID và không cộng nữa. Đơn đã hủy/hết hạn vẫn được ghi nhận vì tiền
   * đã vào tài khoản. Người mua đã xóa tài khoản: đơn vẫn PAID, không cộng cho ai.
   */
  private async applyPaid(order: PaymentOrder): Promise<void> {
    const plan = await this.prisma.plan.findUnique({ where: { code: order.planCode }, select: { days: true } });
    const days = plan?.days ?? 30;
    const result = await this.prisma.$transaction(async (tx) => {
      const paid = await tx.paymentOrder.updateMany({
        where: { id: order.id, status: { not: 'PAID' } },
        data: { status: 'PAID', paidAt: new Date() },
      });
      if (paid.count === 0) return null;
      const fresh = await tx.paymentOrder.findUniqueOrThrow({ where: { id: order.id }, select: { userId: true } });
      if (!fresh.userId) return null;
      // pro_until là timestamp không múi giờ, Prisma ghi theo UTC: so với now() quy về UTC.
      const rows = await tx.$queryRaw<{ pro_until: Date; email: string; name: string }[]>`
        UPDATE users
        SET pro_until = GREATEST(COALESCE(pro_until, now() AT TIME ZONE 'UTC'), now() AT TIME ZONE 'UTC')
          + make_interval(days => ${days}::int)
        WHERE id = ${fresh.userId}::uuid
        RETURNING pro_until, email, name`;
      const u = rows[0];
      if (!u) return null;
      await tx.proGrant.create({
        data: { userId: fresh.userId, days, source: 'ORDER', orderId: order.id, proUntil: u.pro_until },
      });
      // FR-43: chỉ khi đơn vừa chuyển sang PAID (webhook lặp lại đã thoát ở trên).
      await notificationWrite(tx, fresh.userId, 'PAYMENT_SUCCEEDED', order.id);
      return u;
    });
    if (!result) return;
    void this.mail
      .sendProActivated(result.email, result.name, {
        orderCode: Number(order.orderCode),
        amountVnd: order.amountVnd,
        proUntil: result.pro_until,
      })
      .catch((e: unknown) => this.log.error(`Không gửi được email kích hoạt Pro: ${String(e)}`));
  }

  /** Dev/test (nhà cung cấp giả): chủ đơn "trả tiền" trên trang giả, đi đúng đường cộng ngày như webhook thật. */
  async fakePay(userId: string, raw: string): Promise<OrderStatusDto> {
    if (!this.provider.isFake || requiresProductionConfig(process.env)) throw new NotFoundException();
    const order = await this.ownOrder(userId, raw);
    await this.applyPaid(order);
    return this.statusDto(userId, await this.prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } }));
  }

  /**
   * Việc định kỳ (hằng ngày): đơn PENDING quá 24 giờ → EXPIRED; nhắc một lần khi Pro còn ≤ 3 ngày. Nhắc bằng câu UPDATE giành
   * quyền (đánh dấu `pro_reminded_until = pro_until` rồi mới gửi): hai tiến trình chạy cùng lúc không gửi trùng.
   */
  async housekeeping(now: Date = new Date()): Promise<{ expired: number; reminded: number }> {
    const expired = await this.prisma.paymentOrder.updateMany({
      where: { status: 'PENDING', createdAt: { lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
      data: { status: 'EXPIRED' },
    });
    const soon = new Date(now.getTime() + REMIND_BEFORE_MS);
    const due = await this.prisma.$queryRaw<{ id: string; email: string; name: string; pro_until: Date }[]>`
      UPDATE users SET pro_reminded_until = pro_until
      WHERE pro_until > ${now} AND pro_until <= ${soon} AND pro_reminded_until IS DISTINCT FROM pro_until
      RETURNING id, email, name, pro_until`;
    // FR-43: thông báo trong ứng dụng. Mốc pro_until là đối tượng: mỗi kỳ Pro một thông báo, chạy lại không nhân đôi.
    const lapsed = await this.prisma.user.findMany({
      where: { proUntil: { lte: now, gt: new Date(now.getTime() - EXPIRED_NOTICE_WINDOW_MS) } },
      select: { id: true, proUntil: true },
    });
    const notices = [
      ...due.map((u) => ({ userId: u.id, type: 'PRO_EXPIRING' as const, targetId: u.pro_until.toISOString() })),
      ...lapsed.map((u) => ({ userId: u.id, type: 'PRO_EXPIRED' as const, targetId: u.proUntil!.toISOString() })),
    ];
    await notifyMany(this.prisma, notices);
    for (const u of due) {
      try {
        await this.mail.sendProExpiring(u.email, u.name, u.pro_until);
      } catch (e) {
        this.log.error(`Không gửi được email nhắc hết hạn: ${e instanceof Error ? e.name : 'Error'}`);
      }
    }
    if (expired.count || due.length) this.log.log(`Gói trả phí: ${expired.count} đơn hết hạn, ${due.length} email nhắc`);
    return { expired: expired.count, reminded: due.length };
  }

  /** Quản trị: đơn của một tháng (giờ VN) và doanh thu (đơn PAID có paid_at trong tháng). Không trả email, tên (NFR-14). */
  async adminOrders(month: string | undefined, status: PaymentStatus | undefined, now: Date = new Date()): Promise<AdminOrdersDto> {
    const current = vnDay(now).slice(0, 7);
    const m = month ?? current;
    if (m < FIRST_MONTH || m > current) {
      throw new BadRequestException(`Tháng phải từ ${FIRST_MONTH} tới tháng hiện tại (${current}).`);
    }
    const gte = new Date(`${m}-01T00:00:00+07:00`);
    const lt = new Date(`${nextMonthKey(`${m}-01`)}T00:00:00+07:00`);
    const [orders, revenue] = await Promise.all([
      this.prisma.paymentOrder.findMany({
        where: { createdAt: { gte, lt }, ...(status ? { status } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      this.prisma.paymentOrder.aggregate({
        where: { status: 'PAID', paidAt: { gte, lt } },
        _sum: { amountVnd: true },
        _count: true,
      }),
    ]);
    return {
      month: m,
      revenueVnd: revenue._sum.amountVnd ?? 0,
      paidCount: revenue._count,
      orders: orders.map((o) => ({
        orderCode: Number(o.orderCode),
        planCode: o.planCode,
        amountVnd: o.amountVnd,
        status: o.status,
        createdAt: o.createdAt.toISOString(),
        paidAt: o.paidAt?.toISOString() ?? null,
      })),
    };
  }

  /** Quản trị cấp Pro tay (hoàn tiền tay, tặng): cộng dồn như mua, ghi sổ ADMIN kèm lý do. */
  async adminGrant(adminId: string, email: string, days: number, reason: string): Promise<{ proUntil: string }> {
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() }, select: { id: true } });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản có email này.');
    const proUntil = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ pro_until: Date }[]>`
        UPDATE users
        SET pro_until = GREATEST(COALESCE(pro_until, now() AT TIME ZONE 'UTC'), now() AT TIME ZONE 'UTC')
          + make_interval(days => ${days}::int)
        WHERE id = ${user.id}::uuid
        RETURNING pro_until`;
      const until = rows[0].pro_until;
      await tx.proGrant.create({ data: { userId: user.id, days, source: 'ADMIN', adminId, reason, proUntil: until } });
      // FR-46: lý do chỉ ở pro_grants; nhật ký chỉ có id.
      await recordAdminAction(tx, { actorId: adminId, action: 'PRO_GRANT', targetType: 'USER', targetId: user.id });
      return until;
    });
    this.log.log(`Quản trị ${adminId} cấp Pro ${days} ngày`);
    return { proUntil: proUntil.toISOString() };
  }
}
