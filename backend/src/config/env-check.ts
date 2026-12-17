/**
 * R1: kiểm tra biến môi trường khi chạy production, một lần lúc khởi động (gọi đầu main.ts, trước khi nạp AppModule).
 * Báo mọi biến thiếu/sai trong một thông báo; chỉ ghi tên biến và lý do, không bao giờ in giá trị.
 *
 * Hàm thuần: nhận `env` làm tham số, không đọc process.env, không in gì, không import Nest.
 *
 * Lưu ý: danh sách nằm ở hai nơi. Từng module vẫn tự kiểm biến của mình (mail.module: SMTP_HOST, auth.module: JWT_SECRET,
 * budgetAlertConfig: ADMIN_ALERT_EMAIL, createAiProvider: AI_API_KEY, totpKeyFromEnv: TOTP_ENC_KEY) làm lớp phòng thủ thứ hai cho đường không qua main.ts
 * (e2e, seed). Thêm biến bắt buộc mới: cập nhật cả REQUIRED_IN_PRODUCTION. Mọi nơi đọc NODE_ENV dùng nodeEnvOf /
 * requiresProductionConfig ở đây. Giá trị NODE_ENV ngoài development/test/production (Production, prod, staging…) là lỗi:
 * gõ sai một chữ không được bỏ qua toàn bộ kiểm tra.
 */
import { aiModelsFromEnv, isPricedModel, parseAiEnabled, parseMonthlyBudgetUsd } from '../ai/ai-config.js';

/** Thứ tự cố định: thông báo lỗi liệt kê theo thứ tự này. */
export const REQUIRED_IN_PRODUCTION: readonly string[] = [
  'DATABASE_URL',
  'JWT_SECRET',
  'AI_API_KEY',
  'SMTP_HOST',
  'MAIL_FROM',
  'APP_URL',
  'ADMIN_ALERT_EMAIL',
  'RUNNER_SECRET',
  'TOTP_ENC_KEY',
];

/** Chuỗi mẫu của JWT_SECRET trong .env.example: ai cũng biết, dùng ở production thì ai cũng ký được token. */
export const JWT_SECRET_SAMPLE = 'doi-chuoi-nay';
const JWT_SECRET_MIN_LENGTH = 32;
/** Khóa chung giữa backend và runner vòng code (spec vong-code). */
const RUNNER_SECRET_MIN_LENGTH = 16;

export interface EnvCheckResult {
  /** Tên biến bắt buộc còn thiếu (chỉ production). */
  missing: string[];
  /** 'TÊN (lý do)' cho biến có giá trị nhưng sai (chỉ production). */
  invalid: string[];
  /** Cảnh báo không chặn khởi động. */
  warnings: string[];
}

export type NodeEnv = 'development' | 'test' | 'production' | 'unset' | 'invalid';

/**
 * Một cách hiểu NODE_ENV cho mọi nơi (env-check và lớp phòng thủ thứ hai: mail, AI, cảnh báo chi phí).
 * Bỏ khoảng trắng; rỗng = 'unset'; ngoài development/test/production = 'invalid' (không phân biệt "gần đúng").
 */
export function nodeEnvOf(env: NodeJS.ProcessEnv): NodeEnv {
  const value = env.NODE_ENV?.trim();
  if (!value) return 'unset';
  return value === 'development' || value === 'test' || value === 'production' ? value : 'invalid';
}

/**
 * Có bắt buộc đủ cấu hình production không. Giá trị không hợp lệ (Production, prod…) cũng tính là có: đóng an toàn,
 * để đường không qua main.ts (e2e, script) gõ sai một chữ không rơi về AI giả hay email in ra log.
 */
export function requiresProductionConfig(env: NodeJS.ProcessEnv): boolean {
  const nodeEnv = nodeEnvOf(env);
  return nodeEnv === 'production' || nodeEnv === 'invalid';
}

/** Bỏ một dấu chấm cuối của tên miền đầy đủ: 'localhost.' cùng nghĩa với 'localhost'. */
function withoutTrailingDot(host: string): string {
  return host.endsWith('.') ? host.slice(0, -1) : host;
}

/** Hostname trỏ về chính máy đang chạy. URL chuẩn hóa sẵn: chữ thường, IPv4 dạng 4 số, IPv6 rút gọn có ngoặc vuông. */
const LOCAL_HOSTNAMES = new Set(['localhost', '0.0.0.0', '[::1]', '[::]']);
/** Cả dải loopback 127.0.0.0/8, ở dạng IPv4 hoặc IPv6 ánh xạ IPv4 ([::ffff:7f00:1] là 127.0.0.1). */
const LOOPBACK = /^(127\.\d+\.\d+\.\d+|\[::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}\])$/;

function isLocalHostname(hostname: string): boolean {
  const host = withoutTrailingDot(hostname);
  return LOCAL_HOSTNAMES.has(host) || host.endsWith('.localhost') || LOOPBACK.test(host);
}

/**
 * Phân tích APP_URL một lần. Phải là http/https và có hostname: 'localhost:3000' không báo lỗi khi new URL mà bị hiểu thành
 * scheme "localhost:" với hostname rỗng, nên phải xét protocol. Chỉ xét hostname, không dò chuỗi con.
 */
function parseAppUrl(appUrl: string): { problem: 'không phải URL hợp lệ' | 'trỏ về localhost' } | { https: boolean } {
  let url: URL;
  try {
    url = new URL(appUrl);
  } catch {
    return { problem: 'không phải URL hợp lệ' };
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname) return { problem: 'không phải URL hợp lệ' };
  if (isLocalHostname(url.hostname)) return { problem: 'trỏ về localhost' };
  return { https: url.protocol === 'https:' };
}

/** Domain của địa chỉ người gửi: 'Tên <a@b>' → 'b', 'a@b' → 'b' (chữ thường, bỏ dấu chấm cuối). */
function mailDomain(mailFrom: string): string {
  const address = /<([^<>]*)>\s*$/.exec(mailFrom)?.[1] ?? mailFrom;
  return withoutTrailingDot(address.slice(address.lastIndexOf('@') + 1).trim().toLowerCase());
}

/** Khóa mã hóa 2FA: base64 của đúng 32 byte (`openssl rand -base64 32`). Cùng quy tắc với secret-cipher.parseEncKey. */
function isBase64Key32(value: string): boolean {
  return /^[A-Za-z0-9+/]+={0,2}$/.test(value) && Buffer.from(value, 'base64').length === 32;
}

/** Giá trị đã bỏ khoảng trắng; rỗng thì coi như không có. */
function valueOf(env: NodeJS.ProcessEnv, name: string): string | undefined {
  return env[name]?.trim() || undefined;
}

/** Cấu hình chi phí AI: AI_MODEL_TURN / AI_MODEL_FEEDBACK (hoặc mặc định) có trong bảng giá (FR-07 T1); AI_MONTHLY_BUDGET_USD là số dương. Chỉ nêu tên biến, không in giá trị. */
function aiCostConfigProblems(env: NodeJS.ProcessEnv): string[] {
  const models = aiModelsFromEnv(env);
  const problems: string[] = [];
  if (!isPricedModel(models.turn)) problems.push('AI_MODEL_TURN (model không có trong bảng giá)');
  if (!isPricedModel(models.feedback)) problems.push('AI_MODEL_FEEDBACK (model không có trong bảng giá)');
  // Trần sai thì hoặc chặn mọi lượt (0) hoặc làm lỗi mọi lượt (NaN): cùng nhóm "cấu hình chi phí AI".
  if (parseMonthlyBudgetUsd(env.AI_MONTHLY_BUDGET_USD) === null) problems.push('AI_MONTHLY_BUDGET_USD (không phải số dương)');
  // R3: công tắc gõ sai ("False", "0") không được đoán ý: production chặn, dev/test cảnh báo và coi như bật.
  if (parseAiEnabled(env.AI_ENABLED) === null) problems.push('AI_ENABLED (chỉ nhận true hoặc false)');
  return problems;
}

/** AI_MODEL (một model cho mọi lời gọi) đã thay bằng hai biến; còn đặt thì nhắc đổi, không chặn khởi động. */
function legacyAiModel(env: NodeJS.ProcessEnv): string[] {
  return valueOf(env, 'AI_MODEL') ? ['AI_MODEL không còn được đọc: dùng AI_MODEL_TURN và AI_MODEL_FEEDBACK'] : [];
}

export function checkProductionEnv(env: NodeJS.ProcessEnv): EnvCheckResult {
  const nodeEnv = nodeEnvOf(env);
  if (nodeEnv === 'unset') {
    // Review PR A, Nhẹ 6: không kiểm biến production, nhưng vẫn nhắc cấu hình chi phí AI (như development/test).
    return {
      missing: [],
      invalid: [],
      warnings: ['NODE_ENV chưa đặt: không kiểm tra biến môi trường production', ...aiCostConfigProblems(env), ...legacyAiModel(env)],
    };
  }
  if (nodeEnv === 'invalid') {
    // Không in giá trị; không kiểm biến khác vì không biết đây là môi trường nào.
    return {
      missing: [],
      invalid: ['NODE_ENV (giá trị không hợp lệ, phải là development/test/production)'],
      warnings: [],
    };
  }
  if (nodeEnv !== 'production') return { missing: [], invalid: [], warnings: aiCostConfigProblems(env).concat(legacyAiModel(env)) };

  const missing = REQUIRED_IN_PRODUCTION.filter((name) => !valueOf(env, name));
  // Model không có giá → chi phí ghi 0, trần tháng mất tác dụng: production chặn, dev/test chỉ cảnh báo.
  const invalid: string[] = aiCostConfigProblems(env);
  const warnings: string[] = legacyAiModel(env);

  const jwtSecret = valueOf(env, 'JWT_SECRET');
  if (jwtSecret === JWT_SECRET_SAMPLE) invalid.push('JWT_SECRET (đang dùng chuỗi mẫu)');
  else if (jwtSecret && jwtSecret.length < JWT_SECRET_MIN_LENGTH) invalid.push(`JWT_SECRET (ngắn hơn ${JWT_SECRET_MIN_LENGTH} ký tự)`);

  const runnerSecret = valueOf(env, 'RUNNER_SECRET');
  if (runnerSecret && runnerSecret.length < RUNNER_SECRET_MIN_LENGTH) {
    invalid.push(`RUNNER_SECRET (ngắn hơn ${RUNNER_SECRET_MIN_LENGTH} ký tự)`);
  }

  const totpKey = valueOf(env, 'TOTP_ENC_KEY');
  if (totpKey && !isBase64Key32(totpKey)) invalid.push('TOTP_ENC_KEY (không phải base64 của 32 byte)');

  const appUrl = valueOf(env, 'APP_URL');
  if (appUrl) {
    const parsed = parseAppUrl(appUrl);
    if ('problem' in parsed) invalid.push(`APP_URL (${parsed.problem})`);
    else if (!parsed.https) warnings.push('APP_URL không dùng https');
  }

  const mailFrom = valueOf(env, 'MAIL_FROM');
  if (mailFrom && mailDomain(mailFrom) === 'localhost') invalid.push('MAIL_FROM (địa chỉ @localhost)');

  return { missing, invalid, warnings };
}

/** Thiếu hoặc sai → ném một Error gộp tất cả; không thì trả cảnh báo để nơi gọi in. */
export function assertProductionEnv(env: NodeJS.ProcessEnv): string[] {
  const { missing, invalid, warnings } = checkProductionEnv(env);
  if (missing.length === 0 && invalid.length === 0) return warnings;
  const parts = ['Cấu hình production chưa đúng.'];
  if (missing.length > 0) parts.push(`Thiếu: ${missing.join(', ')}.`);
  if (invalid.length > 0) parts.push(`Sai: ${invalid.join(', ')}.`);
  parts.push('Sửa rồi khởi động lại (xem .env.example).');
  throw new Error(parts.join(' '));
}
