/**
 * R2 (specs/chuan-bi-ra-mat): e2e backend chạy trên DB riêng `<tên>_test`, không bao giờ trên DB dev.
 * Thông báo lỗi chỉ nêu tên DB, không in URL đầy đủ (có mật khẩu).
 */

const HAU_TO = '_test';

function parsePostgresUrl(url: string): URL {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error('DATABASE_URL không phải URL hợp lệ.');
  }
  if (u.protocol !== 'postgresql:' && u.protocol !== 'postgres:') {
    throw new Error('DATABASE_URL phải là Postgres (postgresql://...).');
  }
  return u;
}

function dbNameOf(u: URL): string {
  const name = decodeURIComponent(u.pathname.replace(/^\//, ''));
  if (!name || name.includes('/')) throw new Error('DATABASE_URL không có tên DB.');
  return name;
}

/** `.../interview` → `.../interview_test`; đã có đuôi `_test` thì giữ nguyên. Giữ user, mật khẩu, máy chủ, tham số. */
export function testDatabaseUrl(url: string): string {
  const u = parsePostgresUrl(url);
  const name = dbNameOf(u);
  if (!name.endsWith(HAU_TO)) u.pathname = `/${encodeURIComponent(name + HAU_TO)}`;
  return u.toString();
}

/** Tên DB của URL (để log, không lộ mật khẩu). */
export function databaseNameOf(url: string): string {
  return dbNameOf(parsePostgresUrl(url));
}

/** Chặn chạy e2e khi DB không phải DB test (tên phải kết thúc bằng `_test`). */
export function assertTestDatabaseUrl(url: string | undefined): void {
  if (!url) throw new Error('Thiếu DATABASE_URL cho e2e.');
  const name = dbNameOf(parsePostgresUrl(url));
  if (!name.endsWith(HAU_TO)) {
    throw new Error(`DB "${name}" không phải DB test: e2e chỉ chạy trên DB có tên kết thúc bằng "${HAU_TO}". Dừng để không ghi vào DB thật.`);
  }
}
