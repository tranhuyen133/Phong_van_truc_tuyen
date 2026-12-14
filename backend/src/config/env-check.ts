/**
 * R1: kiểm tra biến môi trường khi chạy production, một lần lúc khởi động (gọi đầu main.ts, trước khi nạp AppModule).
 * Báo mọi biến thiếu/sai trong một thông báo; chỉ ghi tên biến và lý do, không bao giờ in giá trị.
 *
 * Hàm thuần: nhận `env` làm tham số, không đọc process.env, không in gì, không import Nest.
 *
 * Lưu ý: danh sách nằm ở hai nơi. Từng module vẫn tự kiểm biến của mình (mail.module: SMTP_HOST, auth.module: JWT_SECRET,
 * budgetAlertConfig: ADMIN_ALERT_EMAIL, createAiProvider: AI_API_KEY) làm lớp phòng thủ thứ hai cho đường không qua main.ts
 * (e2e, seed). Thêm biến bắt buộc mới: cập nhật cả REQUIRED_IN_PRODUCTION.
 */

/** Giá trị NODE_ENV hợp lệ. Giá trị khác (Production, prod, staging…) là lỗi: gõ sai một chữ không được bỏ qua toàn bộ kiểm tra. */
const NODE_ENVS = new Set(['development', 'test', 'production']);

/** Thứ tự cố định: thông báo lỗi liệt kê theo thứ tự này. */
export const REQUIRED_IN_PRODUCTION: readonly string[] = [
  'DATABASE_URL',
  'JWT_SECRET',
  'AI_API_KEY',
  'SMTP_HOST',
  'MAIL_FROM',
  'APP_URL',
  'ADMIN_ALERT_EMAIL',
];

/** Chuỗi mẫu của JWT_SECRET trong .env.example: ai cũng biết, dùng ở production thì ai cũng ký được token. */
export const JWT_SECRET_SAMPLE = 'doi-chuoi-nay';
const JWT_SECRET_MIN_LENGTH = 32;

export interface EnvCheckResult {
  /** Tên biến bắt buộc còn thiếu (chỉ production). */
  missing: string[];
  /** 'TÊN (lý do)' cho biến có giá trị nhưng sai (chỉ production). */
  invalid: string[];
  /** Cảnh báo không chặn khởi động. */
  warnings: string[];
}

/** Hostname trỏ về chính máy đang chạy. URL chuẩn hóa sẵn: chữ thường, IPv6 có ngoặc vuông. */
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '0.0.0.0']);

/** Lỗi của APP_URL (chỉ xét hostname, không dò chuỗi con) hoặc null. */
function appUrlProblem(appUrl: string): 'không phải URL hợp lệ' | 'trỏ về localhost' | null {
  let hostname: string;
  try {
    hostname = new URL(appUrl).hostname;
  } catch {
    return 'không phải URL hợp lệ';
  }
  return LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost') ? 'trỏ về localhost' : null;
}

/** Domain của địa chỉ người gửi: 'Tên <a@b>' → 'b', 'a@b' → 'b' (chữ thường). */
function mailDomain(mailFrom: string): string {
  const address = /<([^<>]*)>\s*$/.exec(mailFrom)?.[1] ?? mailFrom;
  return address.slice(address.lastIndexOf('@') + 1).trim().toLowerCase();
}

/** Giá trị đã bỏ khoảng trắng; rỗng thì coi như không có. */
function valueOf(env: NodeJS.ProcessEnv, name: string): string | undefined {
  return env[name]?.trim() || undefined;
}

export function checkProductionEnv(env: NodeJS.ProcessEnv): EnvCheckResult {
  const nodeEnv = valueOf(env, 'NODE_ENV');
  if (!nodeEnv) {
    return { missing: [], invalid: [], warnings: ['NODE_ENV chưa đặt: không kiểm tra biến môi trường production'] };
  }
  if (!NODE_ENVS.has(nodeEnv)) {
    // Không in giá trị; không kiểm biến khác vì không biết đây là môi trường nào.
    return {
      missing: [],
      invalid: ['NODE_ENV (giá trị không hợp lệ, phải là development/test/production)'],
      warnings: [],
    };
  }
  if (nodeEnv !== 'production') return { missing: [], invalid: [], warnings: [] };

  const missing = REQUIRED_IN_PRODUCTION.filter((name) => !valueOf(env, name));
  const invalid: string[] = [];
  const warnings: string[] = [];

  const jwtSecret = valueOf(env, 'JWT_SECRET');
  if (jwtSecret === JWT_SECRET_SAMPLE) invalid.push('JWT_SECRET (đang dùng chuỗi mẫu)');
  else if (jwtSecret && jwtSecret.length < JWT_SECRET_MIN_LENGTH) invalid.push(`JWT_SECRET (ngắn hơn ${JWT_SECRET_MIN_LENGTH} ký tự)`);

  const appUrl = valueOf(env, 'APP_URL');
  const appUrlError = appUrl ? appUrlProblem(appUrl) : null;
  if (appUrlError) invalid.push(`APP_URL (${appUrlError})`);
  else if (appUrl && !/^https:\/\//i.test(appUrl)) warnings.push('APP_URL không dùng https');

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
