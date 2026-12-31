import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { assertTestDatabaseUrl, databaseNameOf, testDatabaseUrl } from './db-e2e.js';

/**
 * R2 (specs/chuan-bi-ra-mat): globalSetup của e2e backend, chạy MỘT lần trước mọi file e2e.
 * 1. Lấy DATABASE_URL (biến môi trường, hoặc chỉ riêng biến này trong backend/.env), đổi tên DB thành `<tên>_test`.
 * 2. Tạo DB test nếu chưa có (kết nối qua DB gốc). Có rồi thì giữ, không xóa.
 * 3. `prisma migrate deploy` rồi `prisma db seed` (NODE_ENV=test) trên DB test.
 * 4. Đặt process.env.DATABASE_URL = DB test; các worker tạo sau bước này nhận giá trị đó.
 * Không in URL (có mật khẩu), chỉ in tên DB.
 */

const THU_MUC_BACKEND = path.resolve(import.meta.dirname, '..');
const PRISMA_BIN = path.join(THU_MUC_BACKEND, 'node_modules', '.bin', 'prisma');

/** Chỉ lấy DATABASE_URL từ .env, không nạp các biến khác (khóa AI, SMTP… không được lọt vào e2e). */
function databaseUrlFromEnvFile(): string | undefined {
  const file = path.join(THU_MUC_BACKEND, '.env');
  if (!existsSync(file)) return undefined;
  return parseEnv(readFileSync(file, 'utf8')).DATABASE_URL;
}

function prisma(args: string[], url: string): void {
  const r = spawnSync(PRISMA_BIN, args, {
    cwd: THU_MUC_BACKEND,
    env: { ...process.env, DATABASE_URL: url, NODE_ENV: 'test' },
    encoding: 'utf8',
  });
  if (r.status !== 0) {
    throw new Error(`prisma ${args.join(' ')} lỗi trên DB test:\n${(r.stderr || r.stdout || '').slice(-1500)}`);
  }
}

async function ensureDatabase(gocUrl: string, name: string): Promise<void> {
  const goc = new PrismaClient({ datasourceUrl: gocUrl });
  try {
    const rows = await goc.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok FROM pg_database WHERE datname = ${name}`;
    if (rows.length === 0) {
      await goc.$executeRawUnsafe(`CREATE DATABASE "${name.replaceAll('"', '""')}"`);
      console.log(`[e2e] Đã tạo DB test "${name}".`);
    }
  } finally {
    await goc.$disconnect();
  }
}

export default async function setup(): Promise<void> {
  const goc = process.env.DATABASE_URL || databaseUrlFromEnvFile();
  if (!goc) throw new Error('Thiếu DATABASE_URL cho e2e (biến môi trường hoặc backend/.env).');
  const url = testDatabaseUrl(goc);
  assertTestDatabaseUrl(url);
  const name = databaseNameOf(url);
  if (url !== goc) await ensureDatabase(goc, name);
  prisma(['migrate', 'deploy'], url);
  prisma(['db', 'seed'], url);
  process.env.DATABASE_URL = url;
  console.log(`[e2e] Chạy trên DB "${name}".`);
}
