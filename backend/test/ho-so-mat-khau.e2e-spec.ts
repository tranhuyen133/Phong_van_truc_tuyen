import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** spec ho-so-mat-khau: PATCH /me (sửa họ tên), POST /me/password (đổi mật khẩu, đăng xuất nơi khác). */
describe('Hồ sơ và đổi mật khẩu (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  const outbox: MailMessage[] = [];
  const stamp = Date.now();
  const password = 'Matkhau@123';
  const newPassword = 'MatkhauMoi@456';
  const APP_URL = 'http://web.test';

  beforeAll(async () => {
    process.env.APP_URL = APP_URL;
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async (m: MailMessage) => void outbox.push(m) })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'hoso-e2e-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const mailOf = (tag: string) => `hoso-e2e-${tag}-${stamp}@test.vn`;

  async function register(tag: string) {
    const email = mailOf(tag);
    const res = await http().post('/auth/register').send({ email, name: `Người ${tag}`, password, ageConfirmed: true }).expect(201);
    return { email, token: res.body.accessToken as string, id: res.body.user.id as string };
  }

  /** JWT `iat` tính bằng giây: đợi sang giây mới để token cũ chắc chắn phát trước lần đổi mật khẩu (spec mục Giới hạn). */
  async function nextSecond() {
    await new Promise((r) => setTimeout(r, 1000 - (Date.now() % 1000) + 20));
  }

  describe('PATCH /me', () => {
    it('cắt khoảng trắng, trả PublicUser với tên mới; /auth/me thấy tên mới', async () => {
      const u = await register('ten');
      const res = await http().patch('/me').set(auth(u.token)).send({ name: '  Lan  ' }).expect(200);
      expect(res.body).toMatchObject({ id: u.id, email: u.email, name: 'Lan' });
      expect(res.body.passwordHash).toBeUndefined();
      const me = await http().get('/auth/me').set(auth(u.token)).expect(200);
      expect(me.body.name).toBe('Lan');
    });

    it('tên rỗng, 121 ký tự, hoặc có trường lạ → 400, tên không đổi', async () => {
      const u = await register('ten-sai');
      await http().patch('/me').set(auth(u.token)).send({ name: '   ' }).expect(400);
      await http().patch('/me').set(auth(u.token)).send({ name: 'a'.repeat(121) }).expect(400);
      await http().patch('/me').set(auth(u.token)).send({ name: 'Lan', email: 'khac@test.vn' }).expect(400);
      const row = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      expect(row.name).toBe('Người ten-sai');
      expect(row.email).toBe(u.email);
    });

    it('không có token → 401', async () => {
      await http().patch('/me').send({ name: 'Lan' }).expect(401);
    });
  });

  describe('POST /me/password', () => {
    it('đúng: 200 { accessToken }; mật khẩu mới đăng nhập được, mật khẩu cũ thì không', async () => {
      const u = await register('doi');
      const res = await http()
        .post('/me/password')
        .set(auth(u.token))
        .send({ currentPassword: password, newPassword })
        .expect(200);
      expect(typeof res.body.accessToken).toBe('string');
      await http().post('/auth/login').send({ email: u.email, password: newPassword }).expect(200);
      await http().post('/auth/login').send({ email: u.email, password }).expect(401);
    });

    it('token cũ hết hiệu lực (thiết bị khác bị đăng xuất), token mới dùng được', async () => {
      const u = await register('dang-xuat');
      await nextSecond();
      const res = await http()
        .post('/me/password')
        .set(auth(u.token))
        .send({ currentPassword: password, newPassword })
        .expect(200);
      await http().get('/auth/me').set(auth(u.token)).expect(401);
      await http().get('/auth/me').set(auth(res.body.accessToken as string)).expect(200);
    });

    it('sai mật khẩu hiện tại → 401; mật khẩu và token cũ không đổi', async () => {
      const u = await register('sai');
      const before = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      const res = await http()
        .post('/me/password')
        .set(auth(u.token))
        .send({ currentPassword: 'SaiMatKhau@1', newPassword })
        .expect(401);
      expect(res.body.message).toMatch(/Mật khẩu hiện tại không đúng/);
      const after = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      expect(after.passwordHash).toBe(before.passwordHash);
      expect(after.passwordChangedAt).toEqual(before.passwordChangedAt);
      await http().get('/auth/me').set(auth(u.token)).expect(200);
    });

    it('mật khẩu mới 7 ký tự, 129 ký tự, hoặc giống mật khẩu hiện tại → 400; mật khẩu không đổi', async () => {
      const u = await register('moi-sai');
      const before = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      const send = (body: Record<string, unknown>) => http().post('/me/password').set(auth(u.token)).send(body);
      await send({ currentPassword: password, newPassword: 'Ngan@12' }).expect(400);
      await send({ currentPassword: password, newPassword: 'a'.repeat(129) }).expect(400);
      const same = await send({ currentPassword: password, newPassword: password }).expect(400);
      expect(same.body.message).toMatch(/khác mật khẩu hiện tại/);
      await send({ currentPassword: password, newPassword, extra: 1 }).expect(400);
      const after = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      expect(after.passwordHash).toBe(before.passwordHash);
    });

    it('link đặt lại mật khẩu xin trước khi đổi không còn dùng được', async () => {
      const u = await register('link-cu');
      outbox.length = 0;
      await http().post('/auth/forgot-password').send({ email: u.email }).expect(204);
      const mail = outbox.find((m) => m.to === u.email);
      const match = mail?.text.match(new RegExp(`${APP_URL}/dat-lai-mat-khau\\?token=([A-Za-z0-9_-]+)`));
      expect(match).toBeTruthy();
      await http().post('/me/password').set(auth(u.token)).send({ currentPassword: password, newPassword }).expect(200);
      await http()
        .post('/auth/reset-password')
        .send({ token: match![1], password: 'KeXau@999' })
        .expect(400);
      await http().post('/auth/login').send({ email: u.email, password: newPassword }).expect(200);
    });

    it('hash mật khẩu hỏng → 401, không 500', async () => {
      const row = await prisma.user.create({
        data: { email: mailOf('hash-hong'), name: 'X', passwordHash: 'khong-phai-argon2', emailVerifiedAt: new Date() },
      });
      const token = await jwt.signAsync({ sub: row.id, email: row.email });
      await http().post('/me/password').set(auth(token)).send({ currentPassword: password, newPassword }).expect(401);
    });

    it('không có token → 401', async () => {
      await http().post('/me/password').send({ currentPassword: password, newPassword }).expect(401);
    });
  });
});
