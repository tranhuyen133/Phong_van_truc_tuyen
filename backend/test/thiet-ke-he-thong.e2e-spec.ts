import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AiProvider, type AiStreamRequest } from '../src/ai/ai.provider.js';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { readText, toSseResult } from './sse-e2e.js';

/** specs/thiet-ke-he-thong (FR-48): vị trí "Thiết kế hệ thống" bằng dữ liệu cấu hình; AI giả. */
describe('Buổi thiết kế hệ thống (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  let provider: AiProvider;
  const stamp = Date.now();
  const prefix = `tkht-e2e-${stamp}`;
  const industry = `tkht-${stamp}`;
  let admin = { id: '', token: '' };
  let sdTrackId = '';
  let backendTrackId = '';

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
    provider = mod.get(AiProvider);
    vi.spyOn(mod.get(AiService), 'isOverBudget').mockResolvedValue(false);
    admin = await mkUser('admin', 'ADMIN');
    sdTrackId = (await prisma.interviewTrack.findFirstOrThrow({ where: { industry: 'it', slug: 'thiet-ke-he-thong' } })).id;
    backendTrackId = (await prisma.interviewTrack.findFirstOrThrow({ where: { industry: 'it', slug: 'backend' } })).id;
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.adminAuditLog.deleteMany({ where: { actorId: { in: ids } } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.interviewTrack.deleteMany({ where: { industry } });
    await app.close();
  });

  async function mkUser(tag: string, role: 'ADMIN' | 'JOB_SEEKER' = 'JOB_SEEKER') {
    const u = await prisma.user.create({
      data: {
        email: `${prefix}-${tag}@test.vn`,
        name: `TK ${tag}`,
        passwordHash: 'x',
        role,
        ...(role === 'JOB_SEEKER' ? { emailVerifiedAt: new Date(), dataConsentAt: new Date() } : {}),
      },
    });
    return { id: u.id, token: await jwt.signAsync({ sub: u.id, email: u.email }) };
  }

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const as = (t = admin.token) => ({
    get: (p: string) => http().get(p).set(auth(t)),
    post: (p: string, b: object = {}) => http().post(p).set(auth(t)).send(b),
    patch: (p: string, b: object = {}) => http().patch(p).set(auth(t)).send(b),
  });

  async function openingRequest(trackId: string, level: string, token: string) {
    const s = await as(token).post('/practice-sessions', { trackId, level, language: 'vi', mainQuestionCount: 3 }).expect(201);
    const spy = vi.spyOn(provider, 'streamTurn');
    const opened = toSseResult(
      await http().post(`/practice-sessions/${s.body.id}/opening`).set(auth(token)).buffer(true).parse(readText),
    );
    expect(opened.done).toMatchObject({ kind: 'QUESTION' });
    const req = spy.mock.calls[0][0] as AiStreamRequest;
    spy.mockRestore();
    return { id: s.body.id as string, req };
  }

  it('buổi của vị trí mới: lời nhắc có hướng dẫn riêng; nhận xét chấm đúng 4 tiêu chí mới theo thứ tự', async () => {
    const u = await mkUser('buoi');
    const brief = (await prisma.interviewTrack.findUniqueOrThrow({ where: { id: sdTrackId } })).interviewerBrief;
    expect(brief).toBeTruthy();
    const { id, req } = await openingRequest(sdTrackId, 'junior', u.token);
    expect(req.system).toContain(`Hướng dẫn riêng của vị trí này:\n${brief}`);
    expect(req.context.trackName).toBe('Thiết kế hệ thống (Backend)');

    await prisma.practiceTurn.create({
      data: { sessionId: id, seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Em hỏi lại số link mỗi ngày và thời gian lưu.' },
    });
    await as(u.token).post(`/practice-sessions/${id}/end`).expect(200);
    const fb = await as(u.token).get(`/practice-sessions/${id}/feedback`).expect(200);
    expect((fb.body.ratings as { criterionKey: string }[]).map((r) => r.criterionKey)).toEqual([
      'sd_requirements',
      'sd_estimation',
      'sd_components',
      'sd_bottlenecks',
    ]);
    expect((fb.body.ratings as { name: string }[])[0].name).toBe('Làm rõ yêu cầu');
  });

  it('vị trí không có hướng dẫn (backend): lời nhắc không có khối hướng dẫn', async () => {
    const u = await mkUser('backend');
    const { req } = await openingRequest(backendTrackId, 'fresher', u.token);
    expect(req.system).not.toContain('Hướng dẫn riêng của vị trí này');
  });

  it('GET /tracks có codeRound: backend true, thiết kế hệ thống false; tạo buổi CODE cho vị trí mới → 422', async () => {
    const u = await mkUser('tracks');
    const tracks = (await as(u.token).get('/tracks').expect(200)).body as { slug: string; codeRound: boolean }[];
    expect(tracks.find((t) => t.slug === 'backend')?.codeRound).toBe(true);
    expect(tracks.find((t) => t.slug === 'thiet-ke-he-thong')?.codeRound).toBe(false);
    await as(u.token)
      .post('/practice-sessions', { trackId: sdTrackId, level: 'junior', language: 'vi', mainQuestionCount: 3, mode: 'CODE', codeLanguage: 'python' })
      .expect(422);
  });

  it('quản trị: tạo kèm hướng dẫn, sửa, xóa (null); quá 2.000 ký tự → 400; ghi nhật ký TRACK_UPDATE', async () => {
    const created = await as()
      .post('/admin/tracks', { industry, slug: 'ban-hang', nameVi: 'Bán hàng', nameEn: 'Sales', levels: ['fresher'], interviewerBrief: 'Đóng vai khách hàng khó tính.' })
      .expect(201);
    expect(created.body.interviewerBrief).toBe('Đóng vai khách hàng khó tính.');
    const id = created.body.id as string;
    const before = await prisma.adminAuditLog.count({ where: { actorId: admin.id, action: 'TRACK_UPDATE', targetId: id } });
    const upd = await as().patch(`/admin/tracks/${id}`, { interviewerBrief: '  Hỏi về chốt đơn.  ' }).expect(200);
    expect(upd.body.interviewerBrief).toBe('Hỏi về chốt đơn.');
    const list = (await as().get('/admin/tracks').expect(200)).body as { id: string; interviewerBrief: string | null }[];
    expect(list.find((t) => t.id === id)?.interviewerBrief).toBe('Hỏi về chốt đơn.');
    const cleared = await as().patch(`/admin/tracks/${id}`, { interviewerBrief: null }).expect(200);
    expect(cleared.body.interviewerBrief).toBeNull();
    const blank = await as().patch(`/admin/tracks/${id}`, { interviewerBrief: '   ' }).expect(200);
    expect(blank.body.interviewerBrief).toBeNull();
    await as().patch(`/admin/tracks/${id}`, { interviewerBrief: 'x'.repeat(2001) }).expect(400);
    await as().patch(`/admin/tracks/${id}`, { interviewerBrief: 5 }).expect(400);
    const after = await prisma.adminAuditLog.count({ where: { actorId: admin.id, action: 'TRACK_UPDATE', targetId: id } });
    expect(after - before).toBe(3);
  });
});
