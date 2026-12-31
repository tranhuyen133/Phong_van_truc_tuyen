import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Spec don-dep-huong-cu (T5 = M2, T6 = M3): kiểm cấu trúc DB sau khi xóa phần hướng doanh nghiệp.
// Chỉ đọc information_schema / to_regclass / pg_type; không ghi gì. Cần Postgres đã migrate + seed.
const MIGRATIONS = join(import.meta.dirname,'..', 'prisma', 'migrations');

function migrationSql(suffix: string): string {
  const dir = readdirSync(MIGRATIONS).find((d) => d.endsWith(suffix));
  if (!dir) throw new Error(`Chưa có migration *${suffix}`);
  return readFileSync(join(MIGRATIONS, dir, 'migration.sql'), 'utf8');
}

describe('Schema sau dọn dẹp hướng cũ (e2e)', () => {
  const prisma = new PrismaClient();

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function columnExists(table: string, column: string): Promise<boolean> {
    const rows = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = ${table} AND column_name = ${column}`;
    return Number(rows[0]?.n ?? 0) > 0;
  }

  describe('M2: bỏ questions.org_id (tiêu chí 14, 46)', () => {
    it('questions không còn cột org_id, không còn index questions_org_id_idx', async () => {
      expect(await columnExists('questions', 'org_id')).toBe(false);
      const idx = await prisma.$queryRaw<{ r: string | null }[]>`SELECT to_regclass('questions_org_id_idx')::text AS r`;
      expect(idx[0]?.r ?? null).toBeNull();
    });

    it('câu hỏi mẫu "Tổng hai số" còn, kèm 2 template và ít nhất 3 test case', async () => {
      const q = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM questions WHERE title = 'Tổng hai số'`;
      expect(q.length).toBeGreaterThanOrEqual(1);
      const id = q[0]!.id;
      const t = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM question_templates WHERE question_id = ${id}::uuid`;
      const c = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM test_cases WHERE question_id = ${id}::uuid`;
      expect(Number(t[0]?.n)).toBe(2);
      expect(Number(c[0]?.n)).toBeGreaterThanOrEqual(3); // spec vong-code: đề mẫu có 8 test
    });

    it('migration.sql của M2 không có DELETE', () => {
      expect(migrationSql('_bo_org_khoi_cau_hoi')).not.toMatch(/delete/i);
    });
  });

  describe('M3: xóa bảng, enum, cột hướng doanh nghiệp (tiêu chí 15, 16, 46)', () => {
    const dropped = ['organizations', 'memberships'];

    // Spec khong-gian-phong-van-vien (giai đoạn 2) thêm lại bốn bảng cùng tên, cấu trúc mới: một nhóm dùng chung, không có tổ chức.
    it.each(['candidates', 'interviews', 'interview_participants', 'interview_questions'])('bảng %s bản mới không có cột org_id', async (table) => {
      expect(await columnExists(table, 'org_id')).toBe(false);
    });

    it.each(dropped)('bảng %s không còn', async (table) => {
      const rows = await prisma.$queryRaw<{ r: string | null }[]>`SELECT to_regclass(${table})::text AS r`;
      expect(rows[0]?.r ?? null).toBeNull();
    });

    it('không còn enum OrgRole, InterviewStatus, ParticipantRole', async () => {
      const rows = await prisma.$queryRaw<{ typname: string }[]>`
        SELECT typname::text AS typname FROM pg_type
        WHERE typname IN ('OrgRole', 'InterviewStatus', 'ParticipantRole')`;
      expect(rows).toEqual([]);
    });

    it('users không còn cột totp_secret', async () => {
      expect(await columnExists('users', 'totp_secret')).toBe(false);
    });

    it('bảng giữ tạm còn: questions, question_templates, test_cases, enum QuestionType, Difficulty', async () => {
      for (const table of ['questions', 'question_templates', 'test_cases']) {
        const rows = await prisma.$queryRaw<{ r: string | null }[]>`SELECT to_regclass(${table})::text AS r`;
        expect(rows[0]?.r).toBe(table);
      }
      const types = await prisma.$queryRaw<{ typname: string }[]>`
        SELECT typname::text AS typname FROM pg_type WHERE typname IN ('QuestionType', 'Difficulty') ORDER BY typname`;
      expect(types.map((t) => t.typname)).toEqual(['Difficulty', 'QuestionType']);
    });

    it('migration.sql của M3 không có DELETE', () => {
      expect(migrationSql('_xoa_bang_huong_doanh_nghiep')).not.toMatch(/delete/i);
    });
  });
});
