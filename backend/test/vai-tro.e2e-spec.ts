import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Spec don-dep-huong-cu: vai trò nằm trên users.role (enum UserRole: JOB_SEEKER, ADMIN).
// Test T1 đọc cột bằng $queryRaw (viết lúc Prisma Client chưa có trường role) và giữ vậy vì còn kiểm kiểu cột, enum trong DB.
// AiService được thay bằng bản giả (không gọi AI thật); cần Postgres đã migrate + seed.
describe('Vai trò trên users.role (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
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
    jwt = mod.get(JwtService);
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

  // ===== T2: guard đọc vai trò từ DB, token mới chỉ có { sub, email } =====
  const password = 'Matkhau@123';
  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  let seq = 0;
  const newEmail = (tag: string) => `vaitro-e2e-${tag}-${Date.now()}-${++seq}@test.vn`;

  function payloadOf(token: string): Record<string, unknown> {
    const part = token.split('.')[1] ?? '';
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;
  }

  async function register(tag: string): Promise<{ email: string; id: string; token: string; role: unknown }> {
    const email = newEmail(tag);
    const res = await http()
      .post('/auth/register')
      .send({ email, name: `Người ${tag}`, password, ageConfirmed: true })
      .expect(201);
    const body = res.body as { accessToken: string; user: { id: string; role: unknown } };
    return { email, id: body.user.id, token: body.accessToken, role: body.user.role };
  }

  /** Đặt đủ điều kiện luyện tập (đã xác minh email, xác nhận tuổi, đồng ý dữ liệu). */
  async function makeEligible(id: string): Promise<void> {
    const now = new Date();
    await prisma.user.update({ where: { id }, data: { emailVerifiedAt: now, ageConfirmedAt: now, dataConsentAt: now } });
  }

  it('T2. POST /auth/register hợp lệ trả 201, user.role là JOB_SEEKER và users.role trong DB là JOB_SEEKER', async () => {
    const u = await register('dangky');
    expect(u.role).toBe('JOB_SEEKER');
    expect(await roleOf(u.email)).toBe('JOB_SEEKER');
  });

  it('T2. POST /auth/register kèm role ADMIN bị từ chối 400', async () => {
    await http()
      .post('/auth/register')
      .send({ email: newEmail('tukhai'), name: 'Tự khai admin', password, ageConfirmed: true, role: 'ADMIN' })
      .expect(400);
  });

  it('T2. token khi đăng ký và khi đăng nhập không chứa role, có sub và email', async () => {
    const u = await register('token');
    const reg = payloadOf(u.token);
    expect(reg).not.toHaveProperty('role');
    expect(reg).toMatchObject({ sub: u.id, email: u.email });

    const login = await http().post('/auth/login').send({ email: u.email, password }).expect(200);
    const lg = payloadOf((login.body as { accessToken: string }).accessToken);
    expect(lg).not.toHaveProperty('role');
    expect(lg).toMatchObject({ sub: u.id, email: u.email });
  });

  it('T2. token định dạng cũ mang role CANDIDATE của người JOB_SEEKER vẫn gọi được GET /practice-sessions (200)', async () => {
    const now = new Date();
    const user = await prisma.user.create({
      data: {
        email: newEmail('tokencu'),
        name: 'Người token cũ',
        role: 'JOB_SEEKER',
        emailVerifiedAt: now,
        ageConfirmedAt: now,
        dataConsentAt: now,
      },
    });
    const token = await jwt.signAsync({ sub: user.id, email: user.email, role: 'CANDIDATE' });
    await http().get('/practice-sessions').set(auth(token)).expect(200);
  });

  it('T2. người dùng ADMIN (vai trò trong DB) gọi POST /practice-sessions và GET /progress nhận 403', async () => {
    ai.nextTurn.mockResolvedValue({ action: 'NEXT_QUESTION', text: 'Câu 1: Giới thiệu về bản thân.' });
    const u = await register('admin');
    await makeEligible(u.id);
    await prisma.$executeRaw`UPDATE users SET role = 'ADMIN'::"UserRole" WHERE id = ${u.id}::uuid`;
    expect(await roleOf(u.email)).toBe('ADMIN');

    const login = await http().post('/auth/login').send({ email: u.email, password }).expect(200);
    const token = (login.body as { accessToken: string }).accessToken;

    const tracks = await http().get('/tracks').set(auth(token)).expect(200);
    const backend = (tracks.body as { id: string; slug: string }[]).find((t) => t.slug === 'backend');
    expect(backend).toBeDefined();

    await http()
      .post('/practice-sessions')
      .set(auth(token))
      .send({ trackId: backend?.id, level: 'fresher', language: 'vi', mainQuestionCount: 3 })
      .expect(403);
    await http().get('/progress').set(auth(token)).expect(403);
  });

  // ===== T3: tiêu chí 43, ADMIN không tự xóa tài khoản qua DELETE /me =====
  it('T3. ADMIN gọi DELETE /me (đúng mật khẩu) → 403 kèm thông báo, tài khoản và dữ liệu còn nguyên', async () => {
    const u = await register('xoa-admin');
    await prisma.user.update({ where: { id: u.id }, data: { role: 'ADMIN' } });
    const track = await prisma.interviewTrack.findFirstOrThrow();
    await prisma.practiceSession.create({
      data: {
        userId: u.id,
        trackId: track.id,
        level: 'fresher',
        language: 'vi',
        mainQuestionCount: 3,
        status: 'IN_PROGRESS',
        startedAt: new Date(),
      },
    });

    const res = await http().delete('/me').set(auth(u.token)).send({ password }).expect(403);
    expect((res.body as { message?: unknown }).message).toBe(
      'Tài khoản quản trị không tự xóa được. Hãy chuyển quyền quản trị cho tài khoản khác trước.',
    );

    const after = await prisma.user.findUnique({ where: { id: u.id } });
    expect(after).not.toBeNull();
    expect(after?.role).toBe('ADMIN');
    expect(await prisma.practiceSession.count({ where: { userId: u.id } })).toBe(1);
  });

  it('T3. JOB_SEEKER gọi DELETE /me đúng mật khẩu vẫn xóa được (204)', async () => {
    const u = await register('xoa-ungvien');
    await http().delete('/me').set(auth(u.token)).send({ password }).expect(204);
    expect(await prisma.user.findUnique({ where: { id: u.id } })).toBeNull();
  });
});
