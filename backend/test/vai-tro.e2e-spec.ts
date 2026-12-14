import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Spec don-dep-huong-cu: vai trò nằm trên users.role (enum UserRole: JOB_SEEKER, ADMIN).
// Đọc cột role bằng $queryRaw vì Prisma Client chưa có trường role trước T1.
// AiService được thay bằng bản giả (không gọi AI thật); cần Postgres đã migrate + seed.
describe('Vai trò trên users.role (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const ai = { isOverBudget: vi.fn().mockResolvedValue(false), nextTurn: vi.fn() };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AiService)
      .useValue(ai)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'vaitro-e2e-' } } });
    await app.close();
  });

  async function roleOf(email: string): Promise<string | undefined> {
    const rows = await prisma.$queryRaw<{ role: string }[]>`
      SELECT role::text AS role FROM users WHERE email = ${email}`;
    return rows[0]?.role;
  }

  it('T1. cột users.role có kiểu enum UserRole, mặc định JOB_SEEKER, không null', async () => {
    const cols = await prisma.$queryRaw<{ udt_name: string; is_nullable: string; column_default: string | null }[]>`
      SELECT udt_name::text AS udt_name, is_nullable::text AS is_nullable, column_default::text AS column_default
      FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'role'`;
    expect(cols).toHaveLength(1);
    expect(cols[0]?.udt_name).toBe('UserRole');
    expect(cols[0]?.is_nullable).toBe('NO');
    expect(cols[0]?.column_default ?? '').toContain('JOB_SEEKER');

    const labels = await prisma.$queryRaw<{ enumlabel: string }[]>`
      SELECT e.enumlabel::text AS enumlabel
      FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'UserRole'
      ORDER BY e.enumsortorder`;
    expect(labels.map((l) => l.enumlabel)).toEqual(['JOB_SEEKER', 'ADMIN']);
  });

  it('T1. seed đặt admin@demo.vn là ADMIN', async () => {
    expect(await roleOf('admin@demo.vn')).toBe('ADMIN');
  });

  it('T1. người dùng mới tạo không chỉ định vai trò thì là JOB_SEEKER', async () => {
    const email = `vaitro-e2e-${Date.now()}@test.vn`;
    await prisma.user.create({ data: { email, name: 'Người vai trò' } });
    expect(await roleOf(email)).toBe('JOB_SEEKER');
  });
});
