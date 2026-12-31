import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AuthService } from '../src/auth/auth.service.js';
import { EmailTokenService } from '../src/auth/email-token.service.js';
import { totpAt } from '../src/auth/two-factor/totp.js';
import { TwoFactorService } from '../src/auth/two-factor/two-factor.service.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** specs/xac-thuc-2-lop (FR-37). */
describe('Xác thực 2 lớp (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let twoFactor: TwoFactorService;
  const stamp = Date.now();
  const PASSWORD = 'Matkhau@123';
  const transport = { send: async (_m: MailMessage) => undefined };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue(transport)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    twoFactor = mod.get(TwoFactorService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: `2fa-e2e-${stamp}` } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const emailOf = (tag: string) => `2fa-e2e-${stamp}-${tag}@test.vn`;

  async function newUser(tag: string) {
    const res = await http()
      .post('/auth/register')
      .send({ email: emailOf(tag), name: 'Người thử', password: PASSWORD, ageConfirmed: true })
      .expect(201);
    return { id: res.body.user.id as string, email: emailOf(tag), token: res.body.accessToken as string };
  }

  /** Bật 2FA đầy đủ; trả khóa và mã dự phòng. Ghi lại chu kỳ đã dùng để lần đăng nhập sau dùng mã chu kỳ kế tiếp. */
  async function enabledUser(tag: string) {
    const u = await newUser(tag);
    const setup = await http().post('/me/2fa/setup').set(auth(u.token)).expect(201);
    const secret = setup.body.secret as string;
    const enable = await http().post('/me/2fa/enable').set(auth(u.token)).send({ code: totpAt(secret, Date.now()) }).expect(200);
    return { ...u, secret, backupCodes: enable.body.backupCodes as string[] };
  }

  /** Mã của chu kỳ sau: chu kỳ hiện tại đã dùng khi bật (không dùng lại được), +1 vẫn trong khoảng lệch cho phép. */
  const nextCode = (secret: string) => totpAt(secret, Date.now() + 30_000);

  async function ticketOf(email: string): Promise<string> {
    const res = await http().post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    expect(res.body.twoFactorRequired).toBe(true);
    expect(res.body.accessToken).toBeUndefined();
    return res.body.ticket as string;
  }

  it('bật 2FA: chưa setup → 400; mã sai → 400 và vẫn tắt; mã đúng → bật, 10 mã dự phòng; setup lại → 409', async () => {
    const u = await newUser('bat');
    await http().post('/me/2fa/enable').set(auth(u.token)).send({ code: '123456' }).expect(400);

    const setup = await http().post('/me/2fa/setup').set(auth(u.token)).expect(201);
    expect(setup.body.secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(setup.body.otpauthUrl).toContain(`secret=${setup.body.secret}`);
    const secret = setup.body.secret as string;
    const wrong = totpAt(secret, Date.now() + 5 * 60_000);
    await http().post('/me/2fa/enable').set(auth(u.token)).send({ code: wrong }).expect(400);
    expect((await http().get('/auth/me').set(auth(u.token)).expect(200)).body.twoFactorEnabled).toBe(false);

    const enable = await http().post('/me/2fa/enable').set(auth(u.token)).send({ code: totpAt(secret, Date.now()) }).expect(200);
    expect(enable.body.backupCodes).toHaveLength(10);
    const me = await http().get('/auth/me').set(auth(u.token)).expect(200);
    expect(me.body.twoFactorEnabled).toBe(true);
    expect(JSON.stringify(me.body)).not.toContain(secret);

    await http().post('/me/2fa/setup').set(auth(u.token)).expect(409);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(row.totpSecretEnc).not.toContain(secret);
    expect(await prisma.totpBackupCode.count({ where: { userId: u.id } })).toBe(10);
  });

  it('đăng nhập: mật khẩu đúng chỉ ra vé; vé không dùng làm token; mã sai 401; mã đúng ra JWT; mã đó không dùng lại được', async () => {
    const u = await enabledUser('dangnhap');
    const ticket = await ticketOf(u.email);
    await http().get('/auth/me').set(auth(ticket)).expect(401);

    await http().post('/auth/login/2fa').send({ ticket, code: '000000' }).expect(401);
    const code = nextCode(u.secret);
    const ok = await http().post('/auth/login/2fa').send({ ticket, code }).expect(200);
    expect(ok.body.user.twoFactorEnabled).toBe(true);
    await http().get('/auth/me').set(auth(ok.body.accessToken as string)).expect(200);

    const again = await ticketOf(u.email);
    await http().post('/auth/login/2fa').send({ ticket: again, code }).expect(401);
  });

  it('mã dự phòng dùng một lần (không phân biệt hoa thường, gạch); lần hai 401', async () => {
    const u = await enabledUser('duphong');
    const backup = u.backupCodes[0];
    const t1 = await ticketOf(u.email);
    await http().post('/auth/login/2fa').send({ ticket: t1, backupCode: ` ${backup.toLowerCase().replace('-', '')} ` }).expect(200);
    const t2 = await ticketOf(u.email);
    await http().post('/auth/login/2fa').send({ ticket: t2, backupCode: backup }).expect(401);
    await http().post('/auth/login/2fa').send({ ticket: t2, backupCode: u.backupCodes[1] }).expect(200);
    expect(await prisma.totpBackupCode.count({ where: { userId: u.id, usedAt: { not: null } } })).toBe(2);
  });

  it('sai 5 lần → 429, kể cả khi sau đó nhập đúng', async () => {
    const u = await enabledUser('khoa');
    const ticket = await ticketOf(u.email);
    for (let i = 0; i < 5; i++) await http().post('/auth/login/2fa').send({ ticket, code: '000000' }).expect(401);
    await http().post('/auth/login/2fa').send({ ticket, code: nextCode(u.secret) }).expect(429);
    await http().post('/auth/login/2fa').send({ ticket, backupCode: u.backupCodes[0] }).expect(429);
  });

  it('vé hết hạn, vé giả, hoặc vé phát trước lần đổi mật khẩu → 401', async () => {
    const u = await enabledUser('ve');
    const expired = await twoFactor.issueTicket(u.id, u.email, -1);
    await http().post('/auth/login/2fa').send({ ticket: expired, code: nextCode(u.secret) }).expect(401);
    await http().post('/auth/login/2fa').send({ ticket: u.token, code: nextCode(u.secret) }).expect(401);
    await http().post('/auth/login/2fa').send({ ticket: 'abc', code: nextCode(u.secret) }).expect(400);

    const ticket = await ticketOf(u.email);
    await prisma.user.update({ where: { id: u.id }, data: { passwordChangedAt: new Date(Date.now() + 5_000) } });
    await http().post('/auth/login/2fa').send({ ticket, code: nextCode(u.secret) }).expect(401);
  });

  it('body thiếu mã hoặc có cả hai loại mã → 400', async () => {
    const u = await enabledUser('body');
    const ticket = await ticketOf(u.email);
    await http().post('/auth/login/2fa').send({ ticket }).expect(400);
    await http().post('/auth/login/2fa').send({ ticket, code: nextCode(u.secret), backupCode: u.backupCodes[0] }).expect(400);
  });

  it('tắt 2FA cần đúng mật khẩu và đúng mã; xong thì đăng nhập chỉ cần mật khẩu', async () => {
    const u = await enabledUser('tat');
    await http().post('/me/2fa/disable').set(auth(u.token)).send({ password: 'SaiMatKhau1', code: nextCode(u.secret) }).expect(401);
    await http().post('/me/2fa/disable').set(auth(u.token)).send({ password: PASSWORD, code: '000000' }).expect(401);
    await http().post('/me/2fa/disable').set(auth(u.token)).send({ password: PASSWORD, code: nextCode(u.secret) }).expect(204);
    expect(await prisma.totpBackupCode.count({ where: { userId: u.id } })).toBe(0);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    expect([row.totpSecretEnc, row.totpEnabledAt, row.totpLastStep]).toEqual([null, null, null]);

    const login = await http().post('/auth/login').send({ email: u.email, password: PASSWORD }).expect(200);
    expect(login.body.accessToken).toEqual(expect.any(String));
    expect(login.body.user.twoFactorEnabled).toBe(false);
    await http().post('/me/2fa/disable').set(auth(login.body.accessToken as string)).send({ password: PASSWORD, code: '000000' }).expect(400);
  });

  it('tắt 2FA bằng mã dự phòng cũng được', async () => {
    const u = await enabledUser('tatduphong');
    await http().post('/me/2fa/disable').set(auth(u.token)).send({ password: PASSWORD, code: u.backupCodes[3] }).expect(204);
  });

  it('đặt lại mật khẩu qua email không tắt 2FA; xóa tài khoản xóa cả mã dự phòng', async () => {
    const u = await enabledUser('datlai');
    const raw = await app.get(EmailTokenService).issue(u.id, 'RESET_PASSWORD');
    await app.get(AuthService).resetPassword(raw, PASSWORD);
    const ticket = await ticketOf(u.email);
    const ok = await http().post('/auth/login/2fa').send({ ticket, code: nextCode(u.secret) }).expect(200);

    await http().delete('/me').set(auth(ok.body.accessToken as string)).send({ password: PASSWORD }).expect(204);
    expect(await prisma.totpBackupCode.count({ where: { userId: u.id } })).toBe(0);
  });

  it('chưa đăng nhập thì không gọi được API bật/tắt', async () => {
    await http().post('/me/2fa/setup').expect(401);
    await http().post('/me/2fa/enable').send({ code: '123456' }).expect(401);
    await http().post('/me/2fa/disable').send({ password: PASSWORD, code: '123456' }).expect(401);
  });
});
