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

  it('xóa tài khoản người làm: dòng còn, actor = null', async () => {
    const other = await mkUser('qt-tam', 'ADMIN');
    const row = await prisma.adminAuditLog.create({
      data: { actorId: other.id, action: 'PRO_GRANT', targetType: 'USER', targetId: seeker.id },
    });
    await prisma.user.delete({ where: { id: other.id } });
    expect((await prisma.adminAuditLog.findUnique({ where: { id: row.id } }))?.actorId).toBeNull();
  });
});
