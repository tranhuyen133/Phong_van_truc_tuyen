import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import argon2 from 'argon2';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RetentionService } from '../src/retention/retention.service.js';

/** specs/cai-dat-phong-van (giai đoạn 1B): tổ chức, thành viên, mẫu phiếu chấm. Hộp thư giả, không gửi email thật. */
type RoleName = 'ADMIN' | 'JOB_SEEKER' | 'INTERVIEWER';
interface U {
  id: string;
  email: string;
  token: string;
}
const DAY = 24 * 60 * 60 * 1000;
/** PNG 1x1 hợp lệ. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

describe('Cài đặt không gian phỏng vấn (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  const stamp = Date.now();
  const prefix = `cdpv-e2e-${stamp}`;
  const domain = `cdpv${stamp}.vn`;
  const mails: MailMessage[] = [];
  let mailFails = false;
  let admin: U;
  let interviewer: U;
  let seeker: U;
  let before: { name: string; emailDomain: string | null; language: string; retentionDays: number };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({
        send: async (m: MailMessage) => {
          if (mailFails) throw new Error('SMTP hỏng');
          mails.push(m);
        },
      })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);
    before = await prisma.workspaceSettings.findFirstOrThrow({ select: { name: true, emailDomain: true, language: true, retentionDays: true } });
    admin = await mkUser('admin', 'ADMIN');
    interviewer = await mkUser('pvv', 'INTERVIEWER');
    seeker = await mkUser('nguoitimviec', 'JOB_SEEKER');
  });

  beforeEach(() => {
    mails.length = 0;
    mailFails = false;
  });

  afterAll(async () => {
    await prisma.workspaceSettings.updateMany({ data: { ...before, logo: null, logoUpdatedAt: null, updatedById: null } });
    await prisma.memberInvite.deleteMany({ where: { email: { endsWith: `@${domain}` } } });
    await prisma.memberInvite.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.scorecardTemplate.deleteMany({ where: { name: { contains: String(stamp) } } });
    await prisma.scorecardTemplate.updateMany({ where: { name: 'Backend chuẩn' }, data: { isDefault: true } });
    const ids = (await prisma.user.findMany({ where: { OR: [{ email: { startsWith: prefix } }, { email: { endsWith: `@${domain}` } }] }, select: { id: true } })).map((u) => u.id);
    await prisma.adminAuditLog.deleteMany({ where: { actorId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  async function mkUser(tag: string, role: RoleName, o: { verified?: boolean; email?: string } = {}): Promise<U> {
    const email = o.email ?? `${prefix}-${tag}@test.vn`;
    const u = await prisma.user.create({
      data: { email, name: `Tên ${tag}`, passwordHash: 'x', role, emailVerifiedAt: o.verified === false ? null : new Date() },
    });
    return { id: u.id, email, token: await jwt.signAsync({ sub: u.id, email }) };
  }
  const http = () => request(app.getHttpServer());
  const auth = (u: U) => ({ Authorization: `Bearer ${u.token}` });
  const roleOf = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id } })).role;
  const actionsOf = async (targetId: string) =>
    (await prisma.adminAuditLog.findMany({ where: { targetId }, orderBy: { createdAt: 'asc' } })).map((a) => a.action);
  const invite = (emails: string[]) => http().post('/admin/members/invites').set(auth(admin)).send({ emails });
  const tokenIn = (m: MailMessage) => /\/tham-gia\/([\w-]+)/.exec(m.text)![1];
  /** Mời một email và trả token trong thư. */
  async function invited(email: string): Promise<{ token: string; id: string }> {
    await invite([email]).expect(200);
    const row = await prisma.memberInvite.findUniqueOrThrow({ where: { email } });
    return { token: tokenIn(mails.at(-1)!), id: row.id };
  }

  it('JOB_SEEKER và INTERVIEWER gọi API cài đặt → 403; chưa đăng nhập → 401', async () => {
    for (const path of ['/admin/workspace', '/admin/members', '/admin/scorecard-templates']) {
      await http().get(path).set(auth(seeker)).expect(403);
      await http().get(path).set(auth(interviewer)).expect(403);
      await http().get(path).expect(401);
    }
    await http().patch('/admin/workspace').set(auth(interviewer)).send({ name: 'x' }).expect(403);
    await http().post('/admin/members/invites').set(auth(interviewer)).send({ emails: ['a@b.vn'] }).expect(403);
  });

  describe('tổ chức', () => {
    it('sửa tên, tên miền (bỏ @, viết thường), ngôn ngữ, số ngày lưu; đọc lại đúng; ghi nhật ký', async () => {
      const r = await http()
        .patch('/admin/workspace')
        .set(auth(admin))
        .send({ name: '  Công ty Demo ', emailDomain: '@CongTyDemo.vn', language: 'en', retentionDays: 90 })
        .expect(200);
      expect(r.body).toMatchObject({ name: 'Công ty Demo', emailDomain: 'congtydemo.vn', language: 'en', retentionDays: 90, logoUpdatedAt: null });
      expect((await http().get('/admin/workspace').set(auth(admin)).expect(200)).body).toEqual(r.body);
      const log = await prisma.adminAuditLog.findFirst({ where: { actorId: admin.id, action: 'WORKSPACE_UPDATE' } });
      expect(log?.targetType).toBe('WORKSPACE');
      const off = await http().patch('/admin/workspace').set(auth(admin)).send({ emailDomain: '', language: 'vi', retentionDays: 180 }).expect(200);
      expect(off.body.emailDomain).toBeNull();
      expect(off.body.name).toBe('Công ty Demo');
    });

    it.each([[{ name: '' }], [{ emailDomain: 'khong hop le' }], [{ language: 'fr' }], [{ retentionDays: 45 }], [{ la: 1 }]])('dữ liệu sai %j → 400', async (body) => {
      await http().patch('/admin/workspace').set(auth(admin)).send(body).expect(400);
    });

    it('logo: PNG được nhận và trả công khai đúng kiểu; SVG đổi đuôi .png bị từ chối; xóa thì 404', async () => {
      const put = (buf: Buffer, filename: string) => http().put('/admin/workspace/logo').set(auth(admin)).attach('file', buf, { filename, contentType: 'image/png' });
      await put(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), 'logo.png').expect(400);
      await http().get('/workspace/logo').expect(404);
      const ok = await put(PNG, 'logo.png').expect(200);
      expect(ok.body.logoUpdatedAt).toEqual(expect.any(String));
      const img = await http().get('/workspace/logo').expect(200);
      expect(img.headers['content-type']).toBe('image/png');
      expect(img.headers['x-content-type-options']).toBe('nosniff');
      expect(Buffer.compare(img.body as Buffer, PNG)).toBe(0);
      await put(Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]), 'to.png').expect(413);
      await http().put('/admin/workspace/logo').set(auth(admin)).expect(400);
      await http().put('/admin/workspace/logo').set(auth(seeker)).attach('file', PNG, 'a.png').expect(403);
      await http().delete('/admin/workspace/logo').set(auth(admin)).expect(200);
      await http().get('/workspace/logo').expect(404);
    });
  });

  describe('thành viên', () => {
    it('mời 3 email: 1 đúng, 1 đã là thành viên, 1 sai tên miền → 3 kết quả riêng, chỉ gửi 1 email', async () => {
      const member = await mkUser('tv', 'INTERVIEWER', { email: `tv@${domain}` });
      await http().patch('/admin/workspace').set(auth(admin)).send({ emailDomain: domain }).expect(200);
      const moi = `linh.vu@${domain}`;
      const r = await invite([` ${moi.toUpperCase()} `, member.email, 'nguoi@noikhac.vn', moi]).expect(200);
      expect(r.body.results).toEqual([
        { email: moi, status: 'INVITED' },
        { email: member.email, status: 'ALREADY_MEMBER' },
        { email: 'nguoi@noikhac.vn', status: 'WRONG_DOMAIN' },
      ]);
      expect(mails.map((m) => m.to)).toEqual([moi]);
      const again = await invite([moi]).expect(200);
      expect(again.body.results).toEqual([{ email: moi, status: 'ALREADY_INVITED' }]);
      expect(mails).toHaveLength(1);
      await http().patch('/admin/workspace').set(auth(admin)).send({ emailDomain: '' }).expect(200);
    });

    it('danh sách: thành viên và lời mời đang chờ, email che; không lộ token', async () => {
      const email = `cho@${domain}`;
      const { token } = await invited(email);
      const r = await http().get('/admin/members').set(auth(admin)).expect(200);
      expect(r.body.members).toContainEqual({ id: interviewer.id, name: 'Tên pvv', emailMasked: 'cd***@test.vn', role: 'INTERVIEWER', joinedAt: null });
      expect((r.body.members as { id: string }[]).some((m) => m.id === seeker.id)).toBe(false);
      expect(r.body.invites).toContainEqual({ id: expect.any(String), emailMasked: `c***@${domain}`, expiresAt: expect.any(String), expired: false, sent: true });
      expect(JSON.stringify(r.body)).not.toContain(email);
      expect(JSON.stringify(r.body)).not.toContain(token);
    });

    it('nhận lời mời: đúng email đã xác minh → INTERVIEWER, có ngày tham gia, nhật ký; dùng lại link → 404', async () => {
      const u = await mkUser('nhan', 'JOB_SEEKER', { email: `nhan@${domain}` });
      const { token, id } = await invited(u.email);
      const info = await http().get(`/member-invites/${token}`).expect(200);
      expect(info.body).toMatchObject({ workspaceName: 'Công ty Demo', emailMasked: `nh***@${domain}`, hasLogo: false });
      expect(JSON.stringify(info.body)).not.toContain(u.email);
      await http().post(`/member-invites/${token}/accept`).set(auth(u)).expect(200);
      expect(await roleOf(u.id)).toBe('INTERVIEWER');
      expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).interviewerSince).toBeInstanceOf(Date);
      expect(await actionsOf(id)).toEqual(['MEMBER_INVITE']);
      expect(await actionsOf(u.id)).toEqual(['USER_ROLE_CHANGE']);
      await http().get(`/member-invites/${token}`).expect(404);
      await http().post(`/member-invites/${token}/accept`).set(auth(u)).expect(404);
      expect(await prisma.memberInvite.count({ where: { email: u.email } })).toBe(0);
      await http().delete(`/admin/interviewers/${u.id}`).set(auth(admin)).expect(204);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).interviewerSince).toBeNull();
    });

    it('sai email → 403; chưa xác minh email → 403; chưa đăng nhập → 401; vai trò không đổi, lời mời còn', async () => {
      const u = await mkUser('chuaxm', 'JOB_SEEKER', { email: `chuaxm@${domain}`, verified: false });
      const { token } = await invited(u.email);
      await http().post(`/member-invites/${token}/accept`).set(auth(seeker)).expect(403);
      await http().post(`/member-invites/${token}/accept`).set(auth(u)).expect(403);
      await http().post(`/member-invites/${token}/accept`).expect(401);
      expect(await roleOf(seeker.id)).toBe('JOB_SEEKER');
      expect(await roleOf(u.id)).toBe('JOB_SEEKER');
      await http().get(`/member-invites/${token}`).expect(200);
    });

    it('token sai, hết hạn, đã hủy → 404', async () => {
      await http().get('/member-invites/khong-co').expect(404);
      const u = await mkUser('hethan', 'JOB_SEEKER', { email: `hethan@${domain}` });
      const { token, id } = await invited(u.email);
      await prisma.memberInvite.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
      await http().get(`/member-invites/${token}`).expect(404);
      await http().post(`/member-invites/${token}/accept`).set(auth(u)).expect(404);
      await http().post(`/admin/members/invites/${id}/resend`).set(auth(admin)).expect(200);
      const moi = tokenIn(mails.at(-1)!);
      expect(moi).not.toBe(token);
      await http().get(`/member-invites/${token}`).expect(404);
      await http().get(`/member-invites/${moi}`).expect(200);
      await http().delete(`/admin/members/invites/${id}`).set(auth(admin)).expect(204);
      await http().get(`/member-invites/${moi}`).expect(404);
      await http().delete(`/admin/members/invites/${id}`).set(auth(admin)).expect(404);
      expect(await actionsOf(id)).toEqual(['MEMBER_INVITE', 'MEMBER_INVITE_CANCEL']);
    });

    it('bấm nhận hai lần cùng lúc: chỉ cấp và ghi nhật ký một lần', async () => {
      const u = await mkUser('haicung', 'JOB_SEEKER', { email: `haicung@${domain}` });
      const { token } = await invited(u.email);
      const rs = await Promise.all([1, 2].map(() => http().post(`/member-invites/${token}/accept`).set(auth(u))));
      expect(rs.map((r) => r.status).sort((a, b) => a - b)).toEqual([200, 404]);
      expect(await actionsOf(u.id)).toEqual(['USER_ROLE_CHANGE']);
    });

    it('gửi email lỗi: lời mời vẫn còn, báo SEND_FAILED, gửi lại được', async () => {
      const email = `loi@${domain}`;
      mailFails = true;
      expect((await invite([email]).expect(200)).body.results).toEqual([{ email, status: 'SEND_FAILED' }]);
      const row = await prisma.memberInvite.findUniqueOrThrow({ where: { email } });
      expect(row.sentAt).toBeNull();
      mailFails = false;
      await http().post(`/admin/members/invites/${row.id}/resend`).set(auth(admin)).expect(200);
      expect(mails).toHaveLength(1);
      expect((await prisma.memberInvite.findUniqueOrThrow({ where: { email } })).sentAt).toBeInstanceOf(Date);
    });

    it('email mời theo ngôn ngữ đã chọn, tên tổ chức được thoát HTML', async () => {
      await http().patch('/admin/workspace').set(auth(admin)).send({ name: 'A <b>B</b>', language: 'en' }).expect(200);
      await invited(`en@${domain}`);
      expect(mails[0].subject).toContain('invited');
      expect(mails[0].html).toContain('A &lt;b&gt;B&lt;/b&gt;');
      await http().patch('/admin/workspace').set(auth(admin)).send({ name: 'Công ty Demo', language: 'vi' }).expect(200);
    });

    it('quá 10 email, email sai dạng, danh sách rỗng → 400; quá 30 email một giờ → 429', async () => {
      const ds = (n: number, tag: string) => Array.from({ length: n }, (_, i) => `${tag}${i}@${domain}`);
      await invite(ds(11, 'a')).expect(400);
      await invite(['abc']).expect(400);
      await invite([]).expect(400);
      const other = await mkUser('admin2', 'ADMIN');
      const by = (emails: string[]) => http().post('/admin/members/invites').set(auth(other)).send({ emails });
      for (const t of ['x', 'y', 'z']) await by(ds(10, t)).expect(200);
      await by(ds(1, 'w')).expect(429);
      expect(await prisma.memberInvite.count({ where: { email: `w0@${domain}` } })).toBe(0);
    });

    it('xóa tài khoản thì xóa luôn lời mời đang chờ của email đó', async () => {
      const u = await mkUser('xoa', 'JOB_SEEKER', { email: `xoa@${domain}` });
      await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await argon2.hash('Mat-khau-thu-1') } });
      await invited(u.email);
      await http().delete('/me').set(auth(u)).send({ password: 'Mat-khau-thu-1' }).expect(204);
      expect(await prisma.memberInvite.count({ where: { email: u.email } })).toBe(0);
    });

    it('lời mời hết hạn quá 30 ngày thì việc dọn dữ liệu xóa email đó', async () => {
      const now = Date.now();
      const mk = (tag: string, ago: number) =>
        prisma.memberInvite.create({ data: { email: `${tag}@${domain}`, tokenHash: `${tag}-${stamp}`, expiresAt: new Date(now - ago * DAY) } });
      const cu = await mk('cu', 31);
      const moi = await mk('moi', 29);
      await app.get(RetentionService).purge(new Date(now));
      expect(await prisma.memberInvite.findUnique({ where: { id: cu.id } })).toBeNull();
      expect(await prisma.memberInvite.findUnique({ where: { id: moi.id } })).not.toBeNull();
    });
  });

  describe('mẫu phiếu chấm', () => {
    const crit = (name: string, required = true) => ({ name, required, levels: ['Mức một', 'Mức hai', 'Mức ba', 'Mức bốn'] });
    const body = (name: string, criteria = [crit('Giải quyết vấn đề'), crit('Giao tiếp', false)]) => ({ name: `${name} ${stamp}`, criteria });
    const create = async (name: string) =>
      (await http().post('/admin/scorecard-templates').set(auth(admin)).send(body(name)).expect(201)).body as { id: string; name: string; isDefault: boolean };
    const defaults = () => prisma.scorecardTemplate.findMany({ where: { isDefault: true }, select: { id: true } });
    const act = (id: string, a: 'duplicate' | 'default') => http().post(`/admin/scorecard-templates/${id}/${a}`).set(auth(admin));

    it('có sẵn 3 mẫu, "Backend chuẩn" mặc định đứng đầu, 4 tiêu chí đúng thứ tự', async () => {
      const list = (await http().get('/admin/scorecard-templates').set(auth(admin)).expect(200)).body;
      expect(list[0]).toMatchObject({ name: 'Backend chuẩn', isDefault: true });
      expect(list[0].criteria.map((c: { name: string }) => c.name)).toEqual(['Giải quyết vấn đề', 'Chất lượng code', 'Giao tiếp', 'Kiến thức nền']);
      expect(list[0].criteria[0].levels).toHaveLength(4);
      expect(list.map((t: { name: string }) => t.name)).toEqual(expect.arrayContaining(['Frontend', 'Thực tập sinh']));
    });

    it('thêm, sửa (đổi thứ tự), nhân bản, xóa; ghi nhật ký', async () => {
      const t = await create('Mẫu');
      expect(t.isDefault).toBe(false);
      const put = await http()
        .put(`/admin/scorecard-templates/${t.id}`)
        .set(auth(admin))
        .send(body('Mẫu sửa', [crit('Giao tiếp'), crit('Giải quyết vấn đề'), crit('Mới')]))
        .expect(200);
      expect(put.body.criteria.map((c: { name: string }) => c.name)).toEqual(['Giao tiếp', 'Giải quyết vấn đề', 'Mới']);
      const c1 = (await act(t.id, 'duplicate').expect(201)).body;
      const c2 = (await act(t.id, 'duplicate').expect(201)).body;
      expect([c1.name, c2.name]).toEqual([`Mẫu sửa ${stamp} (bản sao)`, `Mẫu sửa ${stamp} (bản sao 2)`]);
      expect(c1).toMatchObject({ isDefault: false, criteria: put.body.criteria });
      await http().delete(`/admin/scorecard-templates/${t.id}`).set(auth(admin)).expect(204);
      expect(await prisma.scorecardCriterion.count({ where: { templateId: t.id } })).toBe(0);
      expect(await actionsOf(t.id)).toEqual(['SCORECARD_CREATE', 'SCORECARD_UPDATE', 'SCORECARD_DELETE']);
      await http().put(`/admin/scorecard-templates/${t.id}`).set(auth(admin)).send(body('Mất')).expect(404);
    });

    it('trùng tên → 409; không tiêu chí bắt buộc, trùng tên tiêu chí, thiếu mức, quá 10 tiêu chí → 400', async () => {
      const t = await create('Trùng');
      const post = (b: object) => http().post('/admin/scorecard-templates').set(auth(admin)).send(b);
      await post(body('Trùng')).expect(409);
      await post(body('A', [crit('x', false)])).expect(400);
      await post(body('A', [crit('x'), crit(' X ')])).expect(400);
      await post(body('A', [])).expect(400);
      await post(body('A', [{ ...crit('x'), levels: ['a', 'b', 'c'] }])).expect(400);
      await post(body('A', [{ ...crit('x'), levels: ['a', 'b', 'c', '  '] }])).expect(400);
      await post(body('A', Array.from({ length: 11 }, (_, i) => crit(`t${i}`)))).expect(400);
      await http().put(`/admin/scorecard-templates/${t.id}`).set(auth(admin)).send({ ...body('x'), name: 'Frontend' }).expect(409);
    });

    it('đổi mặc định cùng lúc nhiều lần: luôn còn đúng một mẫu mặc định; mẫu mặc định không xóa được', async () => {
      const ts = await Promise.all(['M1', 'M2', 'M3', 'M4'].map(create));
      const rs = await Promise.all(ts.map((t) => act(t.id, 'default')));
      expect(rs.map((r) => r.status)).toEqual([200, 200, 200, 200]);
      const d = await defaults();
      expect(d).toHaveLength(1);
      await http().delete(`/admin/scorecard-templates/${d[0].id}`).set(auth(admin)).expect(409);
      const other = ts.find((t) => t.id !== d[0].id)!;
      await Promise.all([act(other.id, 'default'), http().delete(`/admin/scorecard-templates/${other.id}`).set(auth(admin))]);
      expect(await defaults()).toHaveLength(1);
      const backend = await prisma.scorecardTemplate.findUniqueOrThrow({ where: { name: 'Backend chuẩn' } });
      await act(backend.id, 'default').expect(200);
    });
  });
});
