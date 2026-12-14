import { createHash } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** spec tai-khoan: 16 tuổi, xác minh email, quên/đặt lại mật khẩu, xóa tài khoản, giới hạn tần suất. */
describe('Tài khoản (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const outbox: MailMessage[] = [];
  const stamp = Date.now();
  const password = 'Matkhau@123';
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
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'taikhoan-e2e-' } } });
    await app.close();
  });

  beforeEach(() => {
    outbox.length = 0;
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const mailOf = (tag: string) => `taikhoan-e2e-${tag}-${stamp}@test.vn`;
  const tokenIn = (m: MailMessage, path: string) => {
    const match = m.text.match(new RegExp(`${APP_URL}${path}\\?token=([A-Za-z0-9_-]+)`));
    if (!match) throw new Error(`Không thấy link ${path} trong email`);
    return match[1];
  };

  async function register(tag: string) {
    const email = mailOf(tag);
    const res = await http().post('/auth/register').send({ email, name: `Người ${tag}`, password, ageConfirmed: true }).expect(201);
    return { email, token: res.body.accessToken as string, id: res.body.user.id as string };
  }

  describe('Đăng ký: 16 tuổi + gửi email xác minh', () => {
    it('thiếu hoặc false ageConfirmed → 400', async () => {
      await http().post('/auth/register').send({ email: mailOf('tuoi1'), name: 'X', password }).expect(400);
      await http().post('/auth/register').send({ email: mailOf('tuoi2'), name: 'X', password, ageConfirmed: false }).expect(400);
    });

    it('lưu thời điểm xác nhận tuổi, chưa xác minh, gửi đúng 1 email có link; DB chỉ có bản băm', async () => {
      const { email, id } = await register('dk');
      const u = await prisma.user.findUniqueOrThrow({ where: { id } });
      expect(u.ageConfirmedAt).toBeInstanceOf(Date);
      expect(u.emailVerifiedAt).toBeNull();
      expect(outbox).toHaveLength(1);
      expect(outbox[0].to).toBe(email);
      const raw = tokenIn(outbox[0], '/xac-thuc-email');
      const rows = await prisma.emailToken.findMany({ where: { userId: id } });
      expect(rows).toHaveLength(1);
      expect(rows[0].tokenHash).toBe(createHash('sha256').update(raw).digest('hex'));
      expect(rows[0].tokenHash).not.toContain(raw);
    });
  });

  describe('Chưa xác minh', () => {
    it('đăng nhập được, /auth/me báo chưa xác minh, tạo buổi 403 EMAIL_NOT_VERIFIED (trước cả kiểm tra đồng ý)', async () => {
      const { email } = await register('chua');
      const login = await http().post('/auth/login').send({ email, password }).expect(200);
      const me = await http().get('/auth/me').set(auth(login.body.accessToken)).expect(200);
      expect(me.body.emailVerified).toBe(false);
      const track = await prisma.interviewTrack.findFirstOrThrow({ where: { slug: 'backend' } });
      const res = await http()
        .post('/practice-sessions')
        .set(auth(login.body.accessToken))
        .send({ trackId: track.id, level: 'fresher', language: 'vi', mainQuestionCount: 3 })
        .expect(403);
      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
    });
  });

  describe('POST /auth/verify-email', () => {
    it('token đúng → xác minh; dùng lại, sai, hết hạn, sai loại → 400', async () => {
      const { id, token } = await register('xm');
      const raw = tokenIn(outbox[0], '/xac-thuc-email');
      await http().post('/auth/verify-email').send({ token: 'khong-dung' }).expect(400);
      const ok = await http().post('/auth/verify-email').send({ token: raw }).expect(200);
      expect(ok.body.email).toBe(mailOf('xm'));
      const me = await http().get('/auth/me').set(auth(token)).expect(200);
      expect(me.body.emailVerified).toBe(true);
      await http().post('/auth/verify-email').send({ token: raw }).expect(400);

      // Hết hạn: tạo người mới, lùi hạn token.
      outbox.length = 0;
      const b = await register('xm-het');
      const raw2 = tokenIn(outbox[0], '/xac-thuc-email');
      await prisma.emailToken.updateMany({ where: { userId: b.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
      await http().post('/auth/verify-email').send({ token: raw2 }).expect(400);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: b.id } })).emailVerifiedAt).toBeNull();
      expect(id).toBeTruthy();
    });

    it('token đặt lại mật khẩu không dùng để xác minh được', async () => {
      const { email, id } = await register('xm-loai');
      outbox.length = 0;
      await http().post('/auth/forgot-password').send({ email }).expect(204);
      const raw = tokenIn(outbox[0], '/dat-lai-mat-khau');
      await http().post('/auth/verify-email').send({ token: raw }).expect(400);
      expect((await prisma.user.findUniqueOrThrow({ where: { id } })).emailVerifiedAt).toBeNull();
    });
  });

  describe('POST /auth/resend-verification', () => {
    it('email lạ → 204 không gửi; chưa xác minh → gửi; lần 2 trong 60 giây → 429', async () => {
      await http().post('/auth/resend-verification').send({ email: mailOf('khong-co') }).expect(204);
      expect(outbox).toHaveLength(0);

      const { email, id } = await register('gl');
      // Email lúc đăng ký tính là lần gửi đầu: lùi thời điểm để thử gửi lại.
      await prisma.emailToken.updateMany({ where: { userId: id }, data: { createdAt: new Date(Date.now() - 120_000) } });
      outbox.length = 0;
      await http().post('/auth/resend-verification').send({ email }).expect(204);
      expect(outbox).toHaveLength(1);
      await http().post('/auth/resend-verification').send({ email }).expect(429);
      expect(outbox).toHaveLength(1);
    });

    it('đã xác minh → 204 không gửi', async () => {
      const { email, id } = await register('gl-da');
      await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date() } });
      await prisma.emailToken.updateMany({ where: { userId: id }, data: { createdAt: new Date(Date.now() - 120_000) } });
      outbox.length = 0;
      await http().post('/auth/resend-verification').send({ email }).expect(204);
      expect(outbox).toHaveLength(0);
    });
  });

  describe('Quên / đặt lại mật khẩu', () => {
    it('email lạ và email có đều 204; chỉ email có tài khoản nhận thư; lần 2 trong 60 giây im lặng', async () => {
      await http().post('/auth/forgot-password').send({ email: mailOf('lạ') }).expect(204);
      expect(outbox).toHaveLength(0);
      const { email } = await register('qmk');
      outbox.length = 0;
      await http().post('/auth/forgot-password').send({ email }).expect(204);
      expect(outbox).toHaveLength(1);
      expect(outbox[0].to).toBe(email);
      await http().post('/auth/forgot-password').send({ email }).expect(204);
      expect(outbox).toHaveLength(1);
    });

    it('đặt lại: mật khẩu mới dùng được, cũ thì không; token dùng một lần; JWT cũ bị từ chối', async () => {
      const { email, token: oldJwt } = await register('dl');
      outbox.length = 0;
      await http().post('/auth/forgot-password').send({ email }).expect(204);
      const raw = tokenIn(outbox[0], '/dat-lai-mat-khau');
      await http().post('/auth/reset-password').send({ token: raw, password: 'ngan' }).expect(400);
      // JWT tính theo giây: chờ sang giây mới để mốc đổi mật khẩu chắc chắn sau lúc phát JWT cũ.
      await new Promise((r) => setTimeout(r, 1100));
      await http().post('/auth/reset-password').send({ token: raw, password: 'MatKhauMoi@456' }).expect(204);
      await http().post('/auth/reset-password').send({ token: raw, password: 'MatKhauKhac@789' }).expect(400);
      await http().post('/auth/login').send({ email, password }).expect(401);
      const login = await http().post('/auth/login').send({ email, password: 'MatKhauMoi@456' }).expect(200);
      await http().get('/auth/me').set(auth(oldJwt)).expect(401);
      await http().get('/auth/me').set(auth(login.body.accessToken)).expect(200);
    });
  });

  describe('DELETE /me', () => {
    it('sai mật khẩu → 401, không xóa gì', async () => {
      const { token, id } = await register('xoa-sai');
      await http().delete('/me').set(auth(token)).send({ password: 'SaiMatKhau9' }).expect(401);
      expect(await prisma.user.findUnique({ where: { id } })).not.toBeNull();
    });

    it('đúng mật khẩu → xóa người dùng, buổi, token; ai_usage còn và ẩn danh; JWT cũ 401; người khác không đổi', async () => {
      const a = await register('xoa');
      const b = await register('xoa-khac');
      const track = await prisma.interviewTrack.findFirstOrThrow({ where: { slug: 'backend' } });
      const s = await prisma.practiceSession.create({
        data: { userId: a.id, trackId: track.id, level: 'fresher', language: 'vi', mainQuestionCount: 3 },
      });
      const usage = await prisma.aiUsage.create({
        data: { userId: a.id, sessionId: s.id, purpose: 'TURN', model: 'fake', inputTokens: 1, outputTokens: 1, costUsdMicros: 1n },
      });

      await http().delete('/me').set(auth(a.token)).send({ password }).expect(204);

      expect(await prisma.user.findUnique({ where: { id: a.id } })).toBeNull();
      expect(await prisma.practiceSession.count({ where: { userId: a.id } })).toBe(0);
      expect(await prisma.emailToken.count({ where: { userId: a.id } })).toBe(0);
      const left = await prisma.aiUsage.findUniqueOrThrow({ where: { id: usage.id } });
      expect(left.userId).toBeNull();
      expect(left.sessionId).toBeNull();
      await http().get('/auth/me').set(auth(a.token)).expect(401);
      await http().get('/auth/me').set(auth(b.token)).expect(200);
      await prisma.aiUsage.delete({ where: { id: usage.id } });
    });

    it('cần đăng nhập', () => http().delete('/me').send({ password }).expect(401));
  });

  describe('Giới hạn tần suất', () => {
    it('đăng nhập sai quá 10 lần trong 15 phút (cùng email) → 429', async () => {
      const { email } = await register('khoa');
      for (let i = 0; i < 10; i++) await http().post('/auth/login').send({ email, password: 'SaiMatKhau9' }).expect(401);
      await http().post('/auth/login').send({ email, password }).expect(429);
      // Email khác không bị ảnh hưởng.
      const other = await register('khoa-khac');
      await http().post('/auth/login').send({ email: other.email, password }).expect(200);
    });
  });
});
