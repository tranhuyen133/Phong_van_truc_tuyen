import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// FR-07 T2 (specs/buoi-luyen-chu/plan-fr07.md): thêm cột ai_usage.latency_first_token_ms (integer, nullable).
// Đọc information_schema và ghi/đọc 2 dòng ai_usage của riêng test (xóa lại theo id). Cần Postgres đã migrate + seed.
const MIGRATIONS = join(import.meta.dirname, '..', 'prisma', 'migrations');

function migrationSql(suffix: string): string {
  const dir = readdirSync(MIGRATIONS).find((d) => d.endsWith(suffix));
  if (!dir) throw new Error(`Chưa có migration *${suffix}`);
  return readFileSync(join(MIGRATIONS, dir, 'migration.sql'), 'utf8');
}

describe('FR-07 T2: ai_usage.latency_first_token_ms (e2e)', () => {
  const prisma = new PrismaClient();
  const createdIds: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    if (createdIds.length > 0) {
      await prisma.aiUsage.deleteMany({ where: { id: { in: createdIds } } });
    }
    await prisma.$disconnect();
  });

  it('cột latency_first_token_ms có trong ai_usage: integer, nullable, không có default', async () => {
    const rows = await prisma.$queryRaw<
      { data_type: string; is_nullable: string; column_default: string | null }[]
    >`
      SELECT data_type::text AS data_type, is_nullable::text AS is_nullable, column_default::text AS column_default
      FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'ai_usage' AND column_name = 'latency_first_token_ms'`;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({ data_type: 'integer', is_nullable: 'YES', column_default: null });
  });

  it('ghi và đọc lại latencyFirstTokenMs qua Prisma: 1234 và null', async () => {
    const base = {
      userId: null,
      sessionId: null,
      purpose: 'TURN' as const,
      model: 'fake',
      inputTokens: 0,
      outputTokens: 0,
      costUsdMicros: 0n,
    };
    const withLatency = await prisma.aiUsage.create({ data: { ...base, latencyFirstTokenMs: 1234 } });
    createdIds.push(withLatency.id);
    const withoutLatency = await prisma.aiUsage.create({ data: base });
    createdIds.push(withoutLatency.id);

    const a = await prisma.aiUsage.findUniqueOrThrow({ where: { id: withLatency.id } });
    const b = await prisma.aiUsage.findUniqueOrThrow({ where: { id: withoutLatency.id } });
    expect(a.latencyFirstTokenMs).toBe(1234);
    expect(b.latencyFirstTokenMs).toBeNull();
  });

  it('migration.sql _ai_usage_latency_chu_dau chỉ thêm cột INTEGER, không xóa/sửa dữ liệu', () => {
    const sql = migrationSql('_ai_usage_latency_chu_dau');
    expect(sql).toMatch(/ADD COLUMN\s+"latency_first_token_ms"\s+INTEGER/i);
    expect(sql).not.toMatch(/delete|drop|update|truncate/i);
  });
});
