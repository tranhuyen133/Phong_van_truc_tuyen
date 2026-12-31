import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { requiresProductionConfig } from '../config/env-check.js';
import { signCreateRequest, verifyData } from './payos-signature.js';

/** Token tiêm phụ thuộc: e2e có thể thay bằng bản giả theo kịch bản. */
export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface CreateLinkInput {
  orderCode: number;
  amount: number;
  /** payOS: tối đa 9 ký tự với tài khoản ngân hàng không liên kết qua payOS. */
  description: string;
  returnUrl: string;
  cancelUrl: string;
  /** Unix timestamp (giây). */
  expiredAt: number;
}

export interface CreatedLink {
  checkoutUrl: string;
  paymentLinkId: string;
}

/** Phần `data` của webhook payOS (chỉ các trường dùng tới; các trường khác vẫn nằm trong đối tượng để kiểm chữ ký). */
export interface WebhookData {
  orderCode: number;
  amount: number;
  code?: string;
  [k: string]: unknown;
}

export interface PaymentProvider {
  /** false: production chưa cấu hình payOS → không bán. */
  readonly purchasable: boolean;
  /** true: nhà cung cấp giả (dev/test) → có đường mô phỏng thanh toán. */
  readonly isFake: boolean;
  createLink(input: CreateLinkInput): Promise<CreatedLink>;
  /** Hủy link phía payOS; lỗi không chặn người dùng (đơn vẫn CANCELLED ở mình). */
  cancelLink(orderCode: number): Promise<void>;
  /** Chữ ký đúng → `data`; sai hoặc sai dạng → null. */
  verifyWebhook(body: unknown): WebhookData | null;
}

const BUSY = 'Cổng thanh toán đang bận, bạn thử lại sau.';
const TIMEOUT_MS = 15_000;

function webhookData(body: unknown, key: string): WebhookData | null {
  if (!body || typeof body !== 'object') return null;
  const { data, signature } = body as { data?: unknown; signature?: unknown };
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;
  if (!verifyData(key, d, signature)) return null;
  if (typeof d.orderCode !== 'number' || typeof d.amount !== 'number') return null;
  return d as WebhookData;
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export class PayosProvider implements PaymentProvider {
  readonly purchasable = true;
  readonly isFake = false;
  private readonly log = new Logger('PayosProvider');

  constructor(
    private readonly cfg: { clientId: string; apiKey: string; checksumKey: string; baseUrl: string },
    private readonly fetchFn: FetchFn = (url, init) => fetch(url, init),
  ) {}

  private headers() {
    return { 'content-type': 'application/json', 'x-client-id': this.cfg.clientId, 'x-api-key': this.cfg.apiKey };
  }

  async createLink(input: CreateLinkInput): Promise<CreatedLink> {
    const body = { ...input, signature: signCreateRequest(this.cfg.checksumKey, input) };
    let json: { code?: string; desc?: string; data?: { checkoutUrl?: string; paymentLinkId?: string } };
    try {
      const res = await this.fetchFn(`${this.cfg.baseUrl}/v2/payment-requests`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      json = (await res.json()) as typeof json;
    } catch (e) {
      this.log.error(`Không gọi được payOS: ${e instanceof Error ? e.message : String(e)}`);
      throw new ServiceUnavailableException(BUSY);
    }
    const checkoutUrl = json.data?.checkoutUrl;
    const paymentLinkId = json.data?.paymentLinkId;
    if (json.code !== '00' || !checkoutUrl || !paymentLinkId) {
      this.log.error(`payOS từ chối tạo link: code=${json.code ?? '?'} desc=${json.desc ?? '?'}`);
      throw new ServiceUnavailableException(BUSY);
    }
    return { checkoutUrl, paymentLinkId };
  }

  async cancelLink(orderCode: number): Promise<void> {
    try {
      await this.fetchFn(`${this.cfg.baseUrl}/v2/payment-requests/${orderCode}/cancel`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ cancellationReason: 'Người dùng hủy' }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      this.log.warn(`Không hủy được link payOS ${orderCode}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  verifyWebhook(body: unknown): WebhookData | null {
    return webhookData(body, this.cfg.checksumKey);
  }
}

/** Khóa ký của nhà cung cấp giả: công khai, chỉ dùng ở dev/test (không bao giờ ở production). */
export const FAKE_CHECKSUM_KEY = 'khoa-gia-chi-dung-o-dev';

/** Dev/test chưa có khóa payOS: "trang thanh toán" là trang giả của frontend, gọi đường mô phỏng của backend. */
export class FakePaymentProvider implements PaymentProvider {
  readonly purchasable = true;
  readonly isFake = true;

  constructor(private readonly appUrl: string) {}

  async createLink(input: CreateLinkInput): Promise<CreatedLink> {
    return { checkoutUrl: `${this.appUrl}/goi/thanh-toan-gia?ma=${input.orderCode}`, paymentLinkId: `gia-${input.orderCode}` };
  }

  async cancelLink(): Promise<void> {}

  verifyWebhook(body: unknown): WebhookData | null {
    return webhookData(body, FAKE_CHECKSUM_KEY);
  }
}

/** Production chưa cấu hình payOS: không bán, không nhận webhook. */
export class DisabledPaymentProvider implements PaymentProvider {
  readonly purchasable = false;
  readonly isFake = false;

  async createLink(): Promise<CreatedLink> {
    throw new ServiceUnavailableException('Chưa mở bán gói Pro.');
  }

  async cancelLink(): Promise<void> {}

  verifyWebhook(): WebhookData | null {
    return null;
  }
}

export function createPaymentProvider(env: NodeJS.ProcessEnv): PaymentProvider {
  const clientId = env.PAYOS_CLIENT_ID?.trim();
  const apiKey = env.PAYOS_API_KEY?.trim();
  const checksumKey = env.PAYOS_CHECKSUM_KEY?.trim();
  if (clientId && apiKey && checksumKey) {
    return new PayosProvider({
      clientId,
      apiKey,
      checksumKey,
      baseUrl: env.PAYOS_API_URL?.trim() || 'https://api-merchant.payos.vn',
    });
  }
  if (requiresProductionConfig(env)) return new DisabledPaymentProvider();
  return new FakePaymentProvider((env.APP_URL?.trim() || 'http://localhost:3000').replace(/\/$/, ''));
}
