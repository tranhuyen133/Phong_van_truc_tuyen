import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Cần Postgres đã migrate + seed (pnpm db:migrate && pnpm db:seed).
describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const email = `e2e-${Date.now()}@test.vn`;
  const password = 'Matkhau@123';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  describe('POST /auth/register', () => {
    it('tạo tài khoản người tìm việc, trả token và không lộ passwordHash', async () => {
      const res = await http()
        .post('/auth/register')
        .send({ email: `  ${email.toUpperCase()} `, name: 'Người E2E', password, ageConfirmed: true })
        .expect(201);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user).toEqual({ id: expect.any(String), email, name: 'Người E2E', role: 'JOB_SEEKER', emailVerified: false, twoFactorEnabled: false });
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password_hash/);

      const saved = await prisma.user.findUniqueOrThrow({ where: { email } });
      expect(saved.passwordHash).not.toBe(password);
      expect(saved.passwordHash).toMatch(/^\$argon2/);
    });

    it('trả 409 khi email đã tồn tại', () => {
      return http().post('/auth/register').send({ email, name: 'Trùng', password, ageConfirmed: true }).expect(409);
    });

    it('trả 400 khi email sai định dạng', () => {
      return http().post('/auth/register').send({ email: 'khong-phai-email', name: 'X', password }).expect(400);
    });

    it('trả 400 khi mật khẩu ngắn hơn 8 ký tự', () => {
      return http().post('/auth/register').send({ email: 'e2e-ngan@test.vn', name: 'X', password: 'abc123' }).expect(400);
    });

    it('trả 400 khi gửi kèm trường lạ (không cho tự gán vai trò)', () => {
      return http()
        .post('/auth/register')
        .send({ email: 'e2e-role@test.vn', name: 'X', password, ageConfirmed: true, role: 'ADMIN' })
        .expect(400);
    });

    it('trả 400 "Tên không được để trống" khi họ tên chỉ có khoảng trắng', async () => {
      const res = await http()
        .post('/auth/register')
        .send({ email: 'e2e-ten-trong@test.vn', name: '   ', password, ageConfirmed: true })
        .expect(400);
      expect(JSON.stringify(res.body)).toContain('Tên không được để trống');
    });

    it('trả 400 khi họ tên dài hơn 120 ký tự', () => {
      return http()
        .post('/auth/register')
        .send({ email: 'e2e-ten-dai@test.vn', name: 'a'.repeat(121), password, ageConfirmed: true })
        .expect(400);
    });

    it('trả 400 khi mật khẩu dài hơn 128 ký tự', () => {
      return http()
        .post('/auth/register')
        .send({ email: 'e2e-mk-dai@test.vn', name: 'X', password: 'a'.repeat(129), ageConfirmed: true })
        .expect(400);
    });
  });

  describe('POST /auth/login', () => {
    it('đăng nhập đúng trả 200 và token', async () => {
      const res = await http().post('/auth/login').send({ email, password }).expect(200);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user.role).toBe('JOB_SEEKER');
    });

    it('sai mật khẩu và email không tồn tại trả cùng một lỗi 401', async () => {
      const wrongPass = await http().post('/auth/login').send({ email, password: 'SaiMatKhau1' }).expect(401);
      const noUser = await http().post('/auth/login').send({ email: 'e2e-khong-co@test.vn', password }).expect(401);
      expect(wrongPass.body.message).toBe(noUser.body.message);
    });

    // (vai-tro-cu) Bỏ nửa "tài khoản phỏng vấn viên của seed có INTERVIEWER": vai trò INTERVIEWER không còn (spec don-dep-huong-cu). Giữ nửa admin vì đây là chỗ
    // duy nhất kiểm đăng nhập trả role ADMIN (vai-tro.e2e chỉ kiểm cột users.role trong DB).
    it('tài khoản admin trong seed đăng nhập có vai trò ADMIN', async () => {
      const admin = await http().post('/auth/login').send({ email: 'admin@demo.vn', password }).expect(200);
      expect(admin.body.user.role).toBe('ADMIN');
    });
  });

  describe('GET /auth/me', () => {
    it('trả 401 khi không có token', () => {
      return http().get('/auth/me').expect(401);
    });

    it('trả thông tin người dùng hiện tại khi có token', async () => {
      const login = await http().post('/auth/login').send({ email, password }).expect(200);
      const res = await http().get('/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`).expect(200);
      expect(res.body).toEqual({ id: expect.any(String), email, name: 'Người E2E', role: 'JOB_SEEKER', emailVerified: false, twoFactorEnabled: false });
    });

    // Tiêu chí 4 (phần còn lại, T7): tài khoản demo của seed mới đăng nhập và /auth/me trả đúng vai trò.
    it.each([
      ['admin@demo.vn', 'ADMIN'],
      ['timviec@demo.vn', 'JOB_SEEKER'],
    ])('tài khoản seed %s: đăng nhập và /auth/me cùng trả vai trò %s', async (seedEmail, role) => {
      const login = await http().post('/auth/login').send({ email: seedEmail, password }).expect(200);
      expect(login.body.user.role).toBe(role);
      const me = await http().get('/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`).expect(200);
      expect(me.body.role).toBe(role);
    });
  });

  it('/health vẫn công khai', () => {
    return http().get('/health').expect(200);
  });

  it('40. /health không token: body đúng { status: ok, db: connected }, không có số người dùng', async () => {
    const res = await http().get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });
});
