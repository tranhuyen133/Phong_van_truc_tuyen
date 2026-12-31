import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AiProvider, type AiStreamRequest } from '../src/ai/ai.provider.js';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { readText, toSseResult } from './sse-e2e.js';

/** specs/hoi-theo-cv (FR-39): tạo buổi kèm CV đã lưu; buổi giữ bản chép; AI nhận khối CV. */
describe('AI hỏi theo CV (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let provider: AiProvider;
  let trackId = '';
  const stamp = Date.now();
  const password = 'Matkhau@123';
  const extracted = {
    summary: 'Backend fresher.',
    experience: ['Thực tập Node.js 6 tháng tại ABC'],
    projects: ['Hệ thống đặt vé dùng NestJS'],
    skills: ['TypeScript'],
    education: ['ĐH Bách khoa'],
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    provider = mod.get(AiProvider);
    // practice.e2e tạm đẩy chi phí tháng quá trần khi chạy song song; trần đã có test riêng.
    vi.spyOn(mod.get(AiService), 'isOverBudget').mockResolvedValue(false);
    trackId = (await prisma.interviewTrack.findFirstOrThrow({ where: { slug: 'backend' } })).id;
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: 'hoicv-e2e-' } }, select: { id: true } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'hoicv-e2e-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const body = (over: Record<string, unknown> = {}) => ({ trackId, level: 'fresher', language: 'vi', mainQuestionCount: 3, ...over });

  async function newUser(tag: string) {
    const res = await http()
      .post('/auth/register')
      .send({ email: `hoicv-e2e-${tag}-${stamp}@test.vn`, name: `Người ${tag}`, password, ageConfirmed: true })
      .expect(201);
    const id = res.body.user.id as string;
    await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date(), dataConsentAt: new Date() } });
    return { id, token: res.body.accessToken as string };
  }

  const resume = (userId: string, confirmed = true) =>
    prisma.resume.create({
      data: { userId, title: 'CV', text: 'chữ', extracted, confirmedAt: confirmed ? new Date() : null },
    });

  const used = async (userId: string) => (await prisma.practiceDailyUsage.findMany({ where: { userId } })).reduce((n, r) => n + r.count, 0);

  it('CV đã lưu → 201, hasResume, buổi có bản chép; lượt mở đầu nhận khối CV', async () => {
    const u = await newUser('ok');
    const cv = await resume(u.id);
    const res = await http().post('/practice-sessions').set(auth(u.token)).send(body({ resumeId: cv.id })).expect(201);
    expect(res.body.hasResume).toBe(true);
    expect(res.body.resumeSnapshot).toBeUndefined();
    const row = await prisma.practiceSession.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.resumeSnapshot).toContain('- Hệ thống đặt vé dùng NestJS');
    expect(row.resumeSnapshot).toContain('Tóm tắt: Backend fresher.');

    const spy = vi.spyOn(provider, 'streamTurn');
    const opened = toSseResult(
      await http().post(`/practice-sessions/${res.body.id}/opening`).set(auth(u.token)).buffer(true).parse(readText),
    );
    expect(opened.done).toMatchObject({ kind: 'QUESTION' });
    const req = spy.mock.calls[0][0] as AiStreamRequest;
    expect(req.context.resumeSnapshot).toBe(row.resumeSnapshot);
    expect(req.user).toContain('Tóm tắt CV của ứng viên:');
    spy.mockRestore();
  });

  it('không gửi resumeId → hasResume false, không có bản chép', async () => {
    const u = await newUser('khong');
    const res = await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(201);
    expect(res.body.hasResume).toBe(false);
    const row = await prisma.practiceSession.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.resumeSnapshot).toBeNull();
  });

  it('CV người khác → 404; CV chưa lưu → 409; vòng code kèm CV → 400; id sai dạng → 400; không trừ lượt', async () => {
    const owner = await newUser('chu');
    const u = await newUser('loi');
    const other = await resume(owner.id);
    const draft = await resume(u.id, false);
    const mine = await resume(u.id);
    await http().post('/practice-sessions').set(auth(u.token)).send(body({ resumeId: other.id })).expect(404);
    const r409 = await http().post('/practice-sessions').set(auth(u.token)).send(body({ resumeId: draft.id })).expect(409);
    expect(r409.body.message).toMatch(/lưu CV/);
    await http()
      .post('/practice-sessions')
      .set(auth(u.token))
      .send(body({ resumeId: mine.id, mode: 'CODE', codeLanguage: 'python' }))
      .expect(400);
    await http().post('/practice-sessions').set(auth(u.token)).send(body({ resumeId: 'khong-phai-uuid' })).expect(400);
    expect(await used(u.id)).toBe(0);
    expect(await prisma.practiceSession.count({ where: { userId: u.id } })).toBe(0);
  });

  it('sửa rồi xóa CV sau đó: bản chép của buổi không đổi', async () => {
    const u = await newUser('banChep');
    const cv = await resume(u.id);
    const res = await http().post('/practice-sessions').set(auth(u.token)).send(body({ resumeId: cv.id })).expect(201);
    const before = (await prisma.practiceSession.findUniqueOrThrow({ where: { id: res.body.id } })).resumeSnapshot;
    await http()
      .patch(`/resumes/${cv.id}`)
      .set(auth(u.token))
      .send({ extracted: { ...extracted, projects: ['Dự án khác hẳn'] } })
      .expect(200);
    await http().delete(`/resumes/${cv.id}`).set(auth(u.token)).expect(204);
    const after = (await prisma.practiceSession.findUniqueOrThrow({ where: { id: res.body.id } })).resumeSnapshot;
    expect(after).toBe(before);
    expect(after).not.toContain('Dự án khác hẳn');
  });
});
