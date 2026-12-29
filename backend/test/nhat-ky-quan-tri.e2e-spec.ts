import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** specs/nhat-ky-quan-tri (FR-46): nhật ký thao tác ghi của ADMIN, chỉ thêm, không dữ liệu cá nhân. */
describe('Nhật ký thao tác quản trị (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  const stamp = Date.now();
  const prefix = `nkqt-e2e-${stamp}`;
  let admin = { id: '', token: '' };
  let seeker = { id: '', token: '' };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async (_m: MailMessage) => undefined })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);
    admin = await mkUser('admin', 'ADMIN');
    seeker = await mkUser('seeker');
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.adminAuditLog.deleteMany({ where: { OR: [{ actorId: { in: ids } }, { targetId: { in: ids } }] } });
    await prisma.proGrant.deleteMany({ where: { OR: [{ userId: { in: ids } }, { adminId: { in: ids } }] } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  async function mkUser(tag: string, role: 'ADMIN' | 'JOB_SEEKER' = 'JOB_SEEKER') {
    const u = await prisma.user.create({ data: { email: `${prefix}-${tag}@test.vn`, name: `QT ${tag}`, passwordHash: 'x', role } });
    return { id: u.id, token: await jwt.signAsync({ sub: u.id, email: u.email }) };
  }

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  /** Giờ VN → Date UTC. */
  const vn = (iso: string) => new Date(new Date(`${iso}Z`).getTime() - 7 * 3600 * 1000);

  it('cấp Pro thủ công ghi đúng 1 dòng PRO_GRANT (người làm, id người được cấp); không có email, lý do', async () => {
    const buyer = await mkUser('nguoi-mua');
    await http()
      .post('/admin/billing/grants')
      .set(auth(admin.token))
      .send({ email: `${prefix}-nguoi-mua@test.vn`, days: 7, reason: 'Lý do bí mật có số 0912345678' })
      .expect(201);

    const rows = await prisma.adminAuditLog.findMany({ where: { actorId: admin.id, targetId: buyer.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ action: 'PRO_GRANT', targetType: 'USER' });

    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const res = await http().get(`/admin/audit-logs?action=PRO_GRANT&from=${today}&to=${today}`).set(auth(admin.token)).expect(200);
    const mine = (res.body.items as { id: string }[]).find((r) => r.id === rows[0].id);
    expect(mine).toEqual({
      id: rows[0].id,
      action: 'PRO_GRANT',
      targetType: 'USER',
      targetId: buyer.id,
      createdAt: expect.any(String),
      actor: { id: admin.id, name: 'QT admin' },
    });
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('@test.vn');
    expect(body).not.toContain('Lý do bí mật');
  });

  it('cấp Pro lỗi (email không có) → không có dòng nhật ký', async () => {
    const before = await prisma.adminAuditLog.count({ where: { actorId: admin.id } });
    await http()
      .post('/admin/billing/grants')
      .set(auth(admin.token))
      .send({ email: `${prefix}-khong-co@test.vn`, days: 7, reason: 'Hoàn tiền tay đơn lỗi' })
      .expect(404);
    expect(await prisma.adminAuditLog.count({ where: { actorId: admin.id } })).toBe(before);
  });

  it('lọc theo khoảng ngày giờ VN (tính cả hai đầu) và loại; mới nhất trước; phân trang 50 dòng bằng con trỏ', async () => {
    const target = seeker.id;
    const data = [
      // Ngoài khoảng: 23:59 ngày 2001-02-28 (VN) và 00:00 ngày 2001-04-01 (VN).
      { actorId: admin.id, action: 'PRO_GRANT' as const, targetType: 'USER' as const, targetId: target, createdAt: vn('2001-02-28T23:59:00') },
      { actorId: admin.id, action: 'PRO_GRANT' as const, targetType: 'USER' as const, targetId: target, createdAt: vn('2001-04-01T00:00:00') },
      // Trong khoảng: 00:00 ngày 2001-03-01 và 23:59 ngày 2001-03-31 (VN), 53 dòng PRO_GRANT giữa tháng, 2 dòng TRACK_UPDATE.
      { actorId: admin.id, action: 'PRO_GRANT' as const, targetType: 'USER' as const, targetId: target, createdAt: vn('2001-03-01T00:00:00') },
      { actorId: admin.id, action: 'PRO_GRANT' as const, targetType: 'USER' as const, targetId: target, createdAt: vn('2001-03-31T23:59:00') },
      ...Array.from({ length: 53 }, (_, i) => ({
        actorId: admin.id,
        action: 'PRO_GRANT' as const,
        targetType: 'USER' as const,
        targetId: target,
        createdAt: vn(`2001-03-15T10:${String(i).padStart(2, '0')}:00`),
      })),
      { actorId: admin.id, action: 'TRACK_UPDATE' as const, targetType: 'TRACK' as const, targetId: target, createdAt: vn('2001-03-10T08:00:00') },
      { actorId: null, action: 'TRACK_UPDATE' as const, targetType: 'TRACK' as const, targetId: target, createdAt: vn('2001-03-11T08:00:00') },
    ];
    await prisma.adminAuditLog.createMany({ data });

    const page1 = await http().get('/admin/audit-logs?from=2001-03-01&to=2001-03-31').set(auth(admin.token)).expect(200);
    expect(page1.body.items).toHaveLength(50);
    expect(page1.body.nextCursor).toEqual(expect.any(String));
    expect(page1.body.items[0].createdAt).toBe(vn('2001-03-31T23:59:00').toISOString());
    const page2 = await http()
      .get(`/admin/audit-logs?from=2001-03-01&to=2001-03-31&cursor=${page1.body.nextCursor}`)
      .set(auth(admin.token))
      .expect(200);
    expect(page2.body.items).toHaveLength(7);
    expect(page2.body.nextCursor).toBeNull();
    const all = [...page1.body.items, ...page2.body.items] as { id: string; createdAt: string }[];
    expect(new Set(all.map((r) => r.id)).size).toBe(57);
    const times = all.map((r) => r.createdAt);
    expect([...times].sort().reverse()).toEqual(times);
    expect(times.at(-1)).toBe(vn('2001-03-01T00:00:00').toISOString());

    const tracks = await http().get('/admin/audit-logs?action=TRACK_UPDATE&from=2001-03-01&to=2001-03-31').set(auth(admin.token)).expect(200);
    expect(tracks.body.items.map((r: { actor: unknown }) => r.actor)).toEqual([null, { id: admin.id, name: 'QT admin' }]);
  });

  it('không phải ADMIN → 403; khoảng ngày sai, quá 366 ngày, loại lạ → 400; không có route sửa/xóa', async () => {
    await http().get('/admin/audit-logs').set(auth(seeker.token)).expect(403);
    await http().get('/admin/audit-logs').expect(401);
    await http().get('/admin/audit-logs').set(auth(admin.token)).expect(200);
    for (const q of ['from=2001-03-02&to=2001-03-01', 'from=2001-01-01&to=2002-01-03', 'action=XOA', 'from=2001-02-30', 'cursor=abc']) {
      await http().get(`/admin/audit-logs?${q}`).set(auth(admin.token)).expect(400);
    }
    const row = await prisma.adminAuditLog.create({
      data: { actorId: admin.id, action: 'PRO_GRANT', targetType: 'USER', targetId: seeker.id },
    });
    await http().patch(`/admin/audit-logs/${row.id}`).set(auth(admin.token)).send({}).expect(404);
    await http().delete(`/admin/audit-logs/${row.id}`).set(auth(admin.token)).expect(404);
    expect(await prisma.adminAuditLog.findUnique({ where: { id: row.id } })).not.toBeNull();
  });

  describe('lọc theo người và xuất CSV (specs/nhat-ky-loc-xuat)', () => {
    const range = 'from=2002-05-01&to=2002-05-31';
    let other = { id: '', token: '' };

    beforeAll(async () => {
      other = await mkUser('nguoi-hai', 'ADMIN');
      // Tên độc hại: Excel sẽ chạy như công thức nếu không chặn; có cả dấu nháy và dấu phẩy.
      await prisma.user.update({ where: { id: other.id }, data: { name: '=HYPERLINK("x"), Hà' } });
      const base = { targetType: 'TRACK' as const, targetId: seeker.id };
      await prisma.adminAuditLog.createMany({
        data: [
          { ...base, actorId: admin.id, action: 'TRACK_UPDATE', createdAt: vn('2002-05-01T00:00:00') },
          { ...base, actorId: other.id, action: 'TRACK_CREATE', createdAt: vn('2002-05-31T23:59:00') },
          { ...base, actorId: null, action: 'TRACK_UPDATE', createdAt: vn('2002-05-10T08:05:00') },
          { ...base, actorId: other.id, action: 'TRACK_CREATE', createdAt: vn('2002-06-01T00:00:00') },
        ],
      });
    });

    const csv = async (q: string) => (await http().get(`/admin/audit-logs/export?${q}`).set(auth(admin.token)).expect(200)).text;

    it('danh sách người làm: chỉ id và tên, không có người chưa từng thao tác hay email; lọc theo người ghép với loại và ngày', async () => {
      const idle = await mkUser('chua-lam-gi', 'ADMIN');
      const res = await http().get('/admin/audit-logs/actors').set(auth(admin.token)).expect(200);
      const actors = res.body as { id: string; name: string }[];
      expect(actors).toContainEqual({ id: admin.id, name: 'QT admin' });
      expect(actors.some((a) => a.id === idle.id)).toBe(false);
      expect(res.text).not.toContain('@test.vn');

      const mine = await http().get(`/admin/audit-logs?${range}&actorId=${other.id}`).set(auth(admin.token)).expect(200);
      expect(mine.body.items).toHaveLength(1);
      expect(mine.body.items[0].actor.id).toBe(other.id);
      const none = await http().get(`/admin/audit-logs?${range}&actorId=${other.id}&action=TRACK_UPDATE`).set(auth(admin.token)).expect(200);
      expect(none.body.items).toEqual([]);
    });

    it('CSV đúng bộ lọc, giờ VN, mới nhất trước, có BOM; chặn công thức; không có email; ghi đúng một dòng nhật ký', async () => {
      const exportsBefore = await prisma.adminAuditLog.count({ where: { actorId: admin.id, action: 'AUDIT_EXPORT' } });
      const res = await http().get(`/admin/audit-logs/export?${range}`).set(auth(admin.token)).expect(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('nhat-ky-2002-05-01-den-2002-05-31.csv');
      expect(res.headers['cache-control']).toContain('no-store');
      expect(res.text).toBe(
        '\uFEFF' +
          [
            '"Thời gian","Người thực hiện","Thao tác","Loại đối tượng","Mã đối tượng"',
            `"31/05/2002 23:59","'=HYPERLINK(""x""), Hà","Thêm vị trí","Vị trí","${seeker.id}"`,
            `"10/05/2002 08:05","Tài khoản đã xóa","Sửa vị trí","Vị trí","${seeker.id}"`,
            `"01/05/2002 00:00","QT admin","Sửa vị trí","Vị trí","${seeker.id}"`,
            '',
          ].join('\r\n'),
      );
      const logged = await prisma.adminAuditLog.findMany({ where: { actorId: admin.id, action: 'AUDIT_EXPORT' } });
      expect(logged).toHaveLength(exportsBefore + 1);
      expect(logged.at(-1)).toMatchObject({ targetType: 'WORKSPACE' });

      const filtered = await csv(`${range}&actorId=${admin.id}&action=TRACK_UPDATE`);
      expect(filtered.trim().split('\r\n')).toHaveLength(2);
    });

    it('quá 5.000 dòng → 400 và không ghi nhật ký; đúng 5.000 dòng thì xuất được', async () => {
      const row = { actorId: other.id, action: 'TRACK_UPDATE' as const, targetType: 'TRACK' as const, targetId: seeker.id };
      await prisma.adminAuditLog.createMany({ data: Array.from({ length: 5000 }, () => ({ ...row, createdAt: vn('2003-05-15T10:00:00') })) });
      const q = `from=2003-05-01&to=2003-05-31`;
      expect((await csv(q)).trim().split('\r\n')).toHaveLength(5001);
      await prisma.adminAuditLog.create({ data: { ...row, createdAt: vn('2003-05-16T10:00:00') } });
      const before = await prisma.adminAuditLog.count({ where: { actorId: admin.id, action: 'AUDIT_EXPORT' } });
      const res = await http().get(`/admin/audit-logs/export?${q}`).set(auth(admin.token)).expect(400);
      expect(res.body.message).toMatch(/5\.000 dòng/);
      expect(await prisma.adminAuditLog.count({ where: { actorId: admin.id, action: 'AUDIT_EXPORT' } })).toBe(before);
    });

    it('không phải ADMIN → 403, chưa đăng nhập → 401; tham số sai → 400', async () => {
      for (const path of ['actors', 'export']) {
        await http().get(`/admin/audit-logs/${path}`).set(auth(seeker.token)).expect(403);
        await http().get(`/admin/audit-logs/${path}`).expect(401);
      }
      await http().get('/admin/audit-logs?actorId=abc').set(auth(admin.token)).expect(400);
      await http().get('/admin/audit-logs/export?from=2002-05-02&to=2002-05-01').set(auth(admin.token)).expect(400);
    });
  });

  it('xóa tài khoản người làm: dòng còn, actor = null', async () => {
    const other = await mkUser('qt-tam', 'ADMIN');
    const row = await prisma.adminAuditLog.create({
      data: { actorId: other.id, action: 'PRO_GRANT', targetType: 'USER', targetId: seeker.id },
    });
    await prisma.user.delete({ where: { id: other.id } });
    expect((await prisma.adminAuditLog.findUnique({ where: { id: row.id } }))?.actorId).toBeNull();
  });
});
