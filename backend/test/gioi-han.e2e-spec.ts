import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { JwtService } from '@nestjs/jwt';
import { MAIL_TRANSPORT } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** NFR-15: giới hạn số request mỗi IP cho từng route tài khoản (file riêng để đặt mức thấp). */
describe('Giới hạn tần suất theo IP (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  const LIMIT = 3;

  beforeAll(async () => {
    process.env.AUTH_RATE_LIMIT = String(LIMIT);
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async () => undefined })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'gioihan-e2e-' } } });
    await app.close();
  });

  const routes: Array<[string, Record<string, unknown>]> = [
    ['/auth/register', { email: 'khong-hop-le', name: 'X', password: 'x' }],
    ['/auth/login', { email: 'gioihan-e2e@test.vn', password: 'SaiMatKhau9' }],
    ['/auth/verify-email', { token: 'sai' }],
    ['/auth/resend-verification', { email: 'gioihan-e2e@test.vn' }],
    ['/auth/forgot-password', { email: 'gioihan-e2e@test.vn' }],
    ['/auth/reset-password', { token: 'sai', password: 'MatKhauMoi@1' }],
  ];

  it.each(routes)('%s: quá %s request → 429, có thông báo tiếng Việt', async (path, body) => {
    for (let i = 0; i < LIMIT; i++) {
      const res = await request(app.getHttpServer()).post(path).send(body);
      expect(res.status).not.toBe(429);
    }
    const blocked = await request(app.getHttpServer()).post(path).send(body).expect(429);
    expect(blocked.body.message).toMatch(/quá nhiều lần/);
  });

  it('DELETE /me (đã đăng nhập, sai mật khẩu): quá giới hạn → 429', async () => {
    const u = await prisma.user.create({ data: { email: `gioihan-e2e-${Date.now()}@test.vn`, name: 'X', passwordHash: 'x' } });
    const token = await jwt.signAsync({ sub: u.id, email: u.email });
    for (let i = 0; i < LIMIT; i++) {
      await request(app.getHttpServer()).delete('/me').set('Authorization', `Bearer ${token}`).send({ password: 'sai' }).expect(401);
    }
    await request(app.getHttpServer()).delete('/me').set('Authorization', `Bearer ${token}`).send({ password: 'sai' }).expect(429);
  });

  it('POST /me/password (sai mật khẩu hiện tại): quá giới hạn → 429 (spec ho-so-mat-khau, chống dò)', async () => {
    const u = await prisma.user.create({ data: { email: `gioihan-e2e-doi-${Date.now()}@test.vn`, name: 'X', passwordHash: 'x' } });
    const token = await jwt.signAsync({ sub: u.id, email: u.email });
    const body = { currentPassword: 'SaiMatKhau@1', newPassword: 'MatKhauMoi@1' };
    for (let i = 0; i < LIMIT; i++) {
      await request(app.getHttpServer()).post('/me/password').set('Authorization', `Bearer ${token}`).send(body).expect(401);
    }
    await request(app.getHttpServer()).post('/me/password').set('Authorization', `Bearer ${token}`).send(body).expect(429);
  });

  it('GET /auth/me không bị giới hạn theo mức này', async () => {
    for (let i = 0; i < LIMIT + 2; i++) await request(app.getHttpServer()).get('/auth/me').expect(401);
  });
});
