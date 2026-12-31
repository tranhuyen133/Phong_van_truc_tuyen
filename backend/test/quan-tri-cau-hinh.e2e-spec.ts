import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { AiService } from '../src/ai/ai.service.js';
import type { ScoreContext } from '../src/ai/ai.types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** specs/quan-tri-cau-hinh (FR-21): ADMIN quản lý vị trí và tiêu chí; AI giả. */
describe('Quản trị cấu hình vị trí và tiêu chí (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  let ai: AiService;
  let score: MockInstance<AiService['scoreSession']>;
  const stamp = Date.now();
  const prefix = `cauhinh-e2e-${stamp}`;
  const industry = `e2e-${stamp}`;
  let admin = { id: '', token: '' };
  let seeker = { id: '', token: '' };
  let n = 0;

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
    ai = mod.get(AiService);
    vi.spyOn(ai, 'isOverBudget').mockResolvedValue(false);
    score = vi.spyOn(ai, 'scoreSession');
    admin = await mkUser('admin', 'ADMIN');
    seeker = await mkUser('seeker');
    await prisma.user.update({
      where: { id: seeker.id },
      data: { emailVerifiedAt: new Date(), dataConsentAt: new Date() },
    });
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    const tracks = await prisma.interviewTrack.findMany({ where: { industry }, select: { id: true } });
    await prisma.adminAuditLog.deleteMany({ where: { actorId: { in: ids } } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.interviewTrack.deleteMany({ where: { id: { in: tracks.map((t) => t.id) } } });
    await app.close();
  });

  async function mkUser(tag: string, role: 'ADMIN' | 'JOB_SEEKER' = 'JOB_SEEKER') {
    const u = await prisma.user.create({ data: { email: `${prefix}-${tag}@test.vn`, name: `CH ${tag}`, passwordHash: 'x', role } });
    return { id: u.id, token: await jwt.signAsync({ sub: u.id, email: u.email }) };
  }

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const as = (t = admin.token) => ({
    get: (p: string) => http().get(p).set(auth(t)),
    post: (p: string, b: object = {}) => http().post(p).set(auth(t)).send(b),
    patch: (p: string, b: object = {}) => http().patch(p).set(auth(t)).send(b),
    put: (p: string, b: object = {}) => http().put(p).set(auth(t)).send(b),
  });

  async function newTrack(over: Record<string, unknown> = {}) {
    n += 1;
    const res = await as()
      .post('/admin/tracks', { industry, slug: `vi-tri-${n}`, nameVi: `Kế toán ${n}`, nameEn: `Accountant ${n}`, levels: ['intern', 'fresher'], ...over })
      .expect(201);
    return res.body as { id: string; active: boolean; slug: string };
  }

  async function addCriterion(trackId: string, key: string, over: Record<string, unknown> = {}) {
    const res = await as()
      .post(`/admin/tracks/${trackId}/criteria`, {
        key,
        nameVi: `Tiêu chí ${key}`,
        nameEn: `Criterion ${key}`,
        description: `Mô tả ${key}`,
        appliesTo: 'VERBAL',
        ...over,
      })
      .expect(201);
    return res.body as { id: string; key: string; active: boolean; sortOrder: number };
  }

  async function readyTrack() {
    const t = await newTrack();
    const cs = [];
    for (const k of ['a', 'b', 'c']) cs.push(await addCriterion(t.id, k));
    await as().patch(`/admin/tracks/${t.id}`, { active: true }).expect(200);
    return { track: t, criteria: cs };
  }

  /** Người tìm việc mới (đã xác minh, đã đồng ý): mỗi người có hạn mức buổi riêng trong ngày. */
  async function freshSeeker(tag: string) {
    const u = await mkUser(tag);
    await prisma.user.update({ where: { id: u.id }, data: { emailVerifiedAt: new Date(), dataConsentAt: new Date() } });
    return u;
  }

  /** Buổi đã trả lời một câu (ghi thẳng lượt để không cần stream), rồi /end để chấm bằng AI giả. */
  async function scoredSession(trackId: string, token: string) {
    const s = await as(token)
      .post('/practice-sessions', { trackId, level: 'fresher', language: 'vi', mainQuestionCount: 3 })
      .expect(201);
    const id = s.body.id as string;
    await prisma.practiceTurn.createMany({
      data: [
        { sessionId: id, seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: 'Bạn lập báo cáo tài chính thế nào?' },
        { sessionId: id, seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Em đối chiếu sổ cái với chứng từ rồi lập bảng cân đối.' },
      ],
    });
    await as(token).post(`/practice-sessions/${id}/end`).expect(200);
    return id;
  }

  it('quyền: ADMIN được; JOB_SEEKER 403; không token 401 — ở mọi route', async () => {
    const t = await newTrack();
    const c = await addCriterion(t.id, 'k1');
    const routes: [string, string][] = [
      ['get', '/admin/tracks'],
      ['post', '/admin/tracks'],
      ['patch', `/admin/tracks/${t.id}`],
      ['post', `/admin/tracks/${t.id}/criteria`],
      ['patch', `/admin/tracks/${t.id}/criteria/${c.id}`],
      ['put', `/admin/tracks/${t.id}/criteria/order`],
    ];
    for (const [m, p] of routes) {
      await (http() as unknown as Record<string, (p: string) => request.Test>)[m](p).expect(401);
      await (http() as unknown as Record<string, (p: string) => request.Test>)[m](p).set(auth(seeker.token)).expect(403);
    }
    const list = await as().get('/admin/tracks').expect(200);
    const mine = (list.body as { id: string }[]).find((x) => x.id === t.id);
    expect(mine).toMatchObject({ id: t.id, industry, active: false, sessionCount: 0 });
    expect((mine as unknown as { criteria: unknown[] }).criteria).toHaveLength(1);
  });

  it('thêm vị trí → mặc định tắt, không ở GET /tracks; thêm 3 tiêu chí rồi bật → có ở GET /tracks, tạo buổi được', async () => {
    const t = await newTrack();
    expect(t.active).toBe(false);
    const ids = async () => ((await as(seeker.token).get('/tracks').expect(200)).body as { id: string }[]).map((x) => x.id);
    expect(await ids()).not.toContain(t.id);
    await as().patch(`/admin/tracks/${t.id}`, { active: true }).expect(400);
    for (const k of ['a', 'b', 'c']) await addCriterion(t.id, k);
    const on = await as().patch(`/admin/tracks/${t.id}`, { active: true }).expect(200);
    expect(on.body.active).toBe(true);
    expect(await ids()).toContain(t.id);
    await as(seeker.token).post('/practice-sessions', { trackId: t.id, level: 'fresher', language: 'vi', mainQuestionCount: 3 }).expect(201);
  });

  it('luật: < 3 tiêu chí không bật được; tắt tiêu chí làm còn < 3 → 400; tiêu chí thứ 9 → 400; trùng → 409; sửa slug/key → 400', async () => {
    const t = await newTrack();
    await as().patch(`/admin/tracks/${t.id}`, { active: true }).expect(400);
    const cs = [];
    for (const k of ['a', 'b', 'c']) cs.push(await addCriterion(t.id, k));
    await as().patch(`/admin/tracks/${t.id}`, { active: true }).expect(200);
    const off = await as().patch(`/admin/tracks/${t.id}/criteria/${cs[0].id}`, { active: false }).expect(400);
    expect(off.body.message).toMatch(/ít nhất 3 tiêu chí/);
    // Tiêu chí CODE không tính vào luật 3/8.
    await addCriterion(t.id, 'code_x', { appliesTo: 'CODE' });
    for (const k of ['d', 'e', 'f', 'g', 'h']) await addCriterion(t.id, k);
    const ninth = await as()
      .post(`/admin/tracks/${t.id}/criteria`, { key: 'i', nameVi: 'x', nameEn: 'x', description: 'x', appliesTo: 'VERBAL' })
      .expect(400);
    expect(ninth.body.message).toMatch(/tối đa 8/);
    // Tạo tắt thì được; bật lên thành thứ 9 thì không.
    const extra = await addCriterion(t.id, 'i', { active: false });
    expect(extra.active).toBe(false);
    await as().patch(`/admin/tracks/${t.id}/criteria/${extra.id}`, { active: true }).expect(400);

    await as().post('/admin/tracks', { industry, slug: t.slug, nameVi: 'x', nameEn: 'x', levels: ['intern'] }).expect(409);
    await as().post(`/admin/tracks/${t.id}/criteria`, { key: 'a', nameVi: 'x', nameEn: 'x', description: 'x', appliesTo: 'VERBAL' }).expect(409);
    await as().patch(`/admin/tracks/${t.id}`, { slug: 'khac' }).expect(400);
    await as().patch(`/admin/tracks/${t.id}`, { industry: 'khac' }).expect(400);
    await as().patch(`/admin/tracks/${t.id}/criteria/${cs[1].id}`, { key: 'khac' }).expect(400);
    await as().patch(`/admin/tracks/${t.id}/criteria/${cs[1].id}`, { appliesTo: 'CODE' }).expect(400);
    await as().post('/admin/tracks', { industry, slug: 'Có Dấu', nameVi: 'x', nameEn: 'x', levels: ['intern'] }).expect(400);
    await as().post('/admin/tracks', { industry, slug: 'ok-slug', nameVi: 'x', nameEn: 'x', levels: ['chuyen-gia'] }).expect(400);
    await as().post('/admin/tracks', { industry, slug: 'ok-slug', nameVi: 'x', nameEn: 'x', levels: [] }).expect(400);
    await as().post(`/admin/tracks/${t.id}/criteria`, { key: 'Có-dấu', nameVi: 'x', nameEn: 'x', description: 'x', appliesTo: 'VERBAL' }).expect(400);
    await as().patch('/admin/tracks/00000000-0000-4000-8000-000000000000', { nameVi: 'x' }).expect(404);
    await as().patch(`/admin/tracks/${t.id}/criteria/00000000-0000-4000-8000-000000000000`, { nameVi: 'x' }).expect(404);
  });

  it('đổi thứ tự: đúng đủ id → lưu thứ tự mới; thiếu, thừa hoặc id vị trí khác → 400', async () => {
    const { track, criteria } = await readyTrack();
    const other = await readyTrack();
    const order = [criteria[2].id, criteria[0].id, criteria[1].id];
    await as().put(`/admin/tracks/${track.id}/criteria/order`, { ids: order }).expect(200);
    const rows = await prisma.rubricCriterion.findMany({ where: { trackId: track.id }, orderBy: { sortOrder: 'asc' } });
    expect(rows.map((r) => r.id)).toEqual(order);
    await as().put(`/admin/tracks/${track.id}/criteria/order`, { ids: order.slice(1) }).expect(400);
    await as().put(`/admin/tracks/${track.id}/criteria/order`, { ids: [...order, other.criteria[0].id] }).expect(400);
    await as().put(`/admin/tracks/${track.id}/criteria/order`, { ids: [order[0], order[0], order[1]] }).expect(400);
  });

  it('nhật ký FR-46: mỗi thao tác ghi đúng 1 dòng có id, không có tên hay mô tả', async () => {
    const before = await prisma.adminAuditLog.count({ where: { actorId: admin.id } });
    const t = await newTrack();
    const cs = [];
    for (const k of ['a', 'b', 'c']) cs.push(await addCriterion(t.id, k));
    await as().patch(`/admin/tracks/${t.id}`, { active: true, nameVi: 'Tên mới bí mật' }).expect(200);
    await as().patch(`/admin/tracks/${t.id}/criteria/${cs[0].id}`, { description: 'Mô tả mới bí mật' }).expect(200);
    await as().put(`/admin/tracks/${t.id}/criteria/order`, { ids: [cs[1].id, cs[0].id, cs[2].id] }).expect(200);
    // Thao tác lỗi không ghi.
    await as().patch(`/admin/tracks/${t.id}/criteria/${cs[0].id}`, { active: false }).expect(400);

    const rows = await prisma.adminAuditLog.findMany({ where: { actorId: admin.id }, orderBy: { createdAt: 'asc' }, skip: before });
    expect(rows.map((r) => [r.action, r.targetType, r.targetId])).toEqual([
      ['TRACK_CREATE', 'TRACK', t.id],
      ['CRITERION_CREATE', 'CRITERION', cs[0].id],
      ['CRITERION_CREATE', 'CRITERION', cs[1].id],
      ['CRITERION_CREATE', 'CRITERION', cs[2].id],
      ['TRACK_UPDATE', 'TRACK', t.id],
      ['CRITERION_UPDATE', 'CRITERION', cs[0].id],
      ['CRITERIA_REORDER', 'TRACK', t.id],
    ]);
    expect(JSON.stringify(rows)).not.toMatch(/bí mật/);
  });

  it('tắt vị trí: tạo buổi mới bị chặn như hiện nay; buổi đang dở vẫn chấm được', async () => {
    const { track } = await readyTrack();
    const seeker = await freshSeeker('tat-vi-tri');
    const s = await as(seeker.token)
      .post('/practice-sessions', { trackId: track.id, level: 'fresher', language: 'vi', mainQuestionCount: 3 })
      .expect(201);
    await as().patch(`/admin/tracks/${track.id}`, { active: false }).expect(200);
    await as(seeker.token).post('/practice-sessions', { trackId: track.id, level: 'fresher', language: 'vi', mainQuestionCount: 3 }).expect(400);
    await prisma.practiceTurn.createMany({
      data: [
        { sessionId: s.body.id, seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: 'Câu hỏi?' },
        { sessionId: s.body.id, seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Câu trả lời đủ dài để chấm điểm.' },
      ],
    });
    const ended = await as(seeker.token).post(`/practice-sessions/${s.body.id}/end`).expect(200);
    expect(ended.body.status).toBe('COMPLETED');
  });

  it('đổi tên tiêu chí sau khi chấm: nhận xét buổi cũ giữ tên cũ; tiêu chí đã tắt không vào ScoreContext buổi sau', async () => {
    const { track, criteria } = await readyTrack();
    await addCriterion(track.id, 'd');
    const u = await freshSeeker('doi-ten');
    const first = await scoredSession(track.id, u.token);
    await as().patch(`/admin/tracks/${track.id}/criteria/${criteria[0].id}`, { nameVi: 'Tên đã đổi' }).expect(200);
    const fb = await as(u.token).get(`/practice-sessions/${first}/feedback`).expect(200);
    const a = (fb.body.ratings as { criterionKey: string; name: string; description: string }[]).find((r) => r.criterionKey === 'a');
    expect(a).toMatchObject({ name: 'Tiêu chí a', description: 'Mô tả a' });

    await as().patch(`/admin/tracks/${track.id}/criteria/${criteria[1].id}`, { active: false }).expect(200);
    score.mockClear();
    await scoredSession(track.id, u.token);
    const ctx = score.mock.calls[0][0] as ScoreContext;
    expect(ctx.criteria.map((c) => c.key)).toEqual(['a', 'c', 'd']);
    expect(ctx.criteria[0].name).toBe('Tên đã đổi');
    const list = ((await as(seeker.token).get('/tracks').expect(200)).body as { id: string; criteria: { key: string }[] }[]).find(
      (x) => x.id === track.id,
    );
    expect(list?.criteria.map((c) => c.key)).toEqual(['a', 'c', 'd']);
  });
});
