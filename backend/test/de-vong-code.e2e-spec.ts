import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { CODE_RUNNER, type CodeRunner } from '../src/code-round/code-runner.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { RunResult } from '../src/runner/run-result.js';

/**
 * specs/de-vong-code (FR-45). Runner giả: code chứa ECHO → in lại input; còn lại in "sai".
 * Đề của test gắn với vị trí riêng (slug có dấu thời gian) để không đụng 12 đề mẫu.
 */
class EchoRunner implements CodeRunner {
  calls: Array<{ language: string; code: string; inputs: string[] }> = [];
  async run(language: string, code: string, inputs: string[]): Promise<RunResult[]> {
    this.calls.push({ language, code, inputs });
    return inputs.map((input) => ({
      status: 'OK',
      stdout: code.includes('ECHO') ? `${input}\n` : 'sai\n',
      stderr: '',
      timeMs: 2,
      truncated: false,
    }));
  }
}

describe('Quản trị đề vòng code (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  const runner = new EchoRunner();
  const stamp = Date.now();
  const prefix = `devongcode-e2e-${stamp}`;
  const slug = `e2e-de-${stamp}`;
  let trackId = '';
  let admin = { id: '', token: '' };
  let n = 0;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CODE_RUNNER)
      .useValue(runner)
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async (_m: MailMessage) => undefined })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);
    trackId = (
      await prisma.interviewTrack.create({ data: { industry: `e2e-${stamp}`, slug, nameVi: 'Đề e2e', nameEn: 'Problems e2e', levels: ['intern'] } })
    ).id;
    admin = await mkUser('admin', 'ADMIN');
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.adminAuditLog.deleteMany({ where: { actorId: { in: ids } } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.question.deleteMany({ where: { trackSlugs: { has: slug } } });
    await prisma.interviewTrack.delete({ where: { id: trackId } });
    await app.close();
  });

  async function mkUser(tag: string, role: 'ADMIN' | 'JOB_SEEKER' = 'JOB_SEEKER') {
    const u = await prisma.user.create({
      data: {
        email: `${prefix}-${tag}@test.vn`,
        name: `DE ${tag}`,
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
    put: (p: string, b: object = {}) => http().put(p).set(auth(t)).send(b),
    patch: (p: string, b: object = {}) => http().patch(p).set(auth(t)).send(b),
  });

  function content(over: Record<string, unknown> = {}) {
    n += 1;
    return {
      title: `Đề e2e ${stamp} số ${n}`,
      bodyMd: 'In lại input.\n\nVí dụ: nhập `abc` in `abc`.',
      type: 'ALGORITHM',
      difficulty: 'EASY',
      tags: ['chuỗi'],
      solutionMd: 'Đọc rồi in.',
      trackSlugs: [slug],
      levels: ['intern'],
      languages: [
        { language: 'python', starterCode: '# khoi dau\n', referenceCode: 'print(input())  # ECHO-REF-BIMAT' },
        { language: 'javascript', starterCode: '// khoi dau\n', referenceCode: '// ECHO-REF-BIMAT' },
      ],
      tests: [
        { input: 'cong-khai-1', expectedOutput: 'cong-khai-1', isHidden: false },
        { input: 'an-1', expectedOutput: 'an-1', isHidden: true },
      ],
      ...over,
    };
  }

  async function create(over: Record<string, unknown> = {}) {
    const res = await as().post('/admin/questions', content(over)).expect(201);
    return res.body as { id: string; active: boolean; verifiedAt: string | null };
  }

  async function readyQuestion(over: Record<string, unknown> = {}) {
    const q = await create(over);
    await as().post(`/admin/questions/${q.id}/verify`).expect(200);
    await as().patch(`/admin/questions/${q.id}/active`, { active: true }).expect(200);
    return q;
  }

  /** Buổi CODE trên vị trí riêng của test, với người tìm việc mới (hạn mức ngày riêng). */
  async function codeSession(tag: string) {
    const u = await mkUser(tag);
    const res = await as(u.token).post('/practice-sessions', {
      trackId,
      level: 'intern',
      language: 'vi',
      mainQuestionCount: 3,
      mode: 'CODE',
      codeLanguage: 'python',
    });
    return { token: u.token, res };
  }

  it('quyền: ADMIN được; JOB_SEEKER 403; không token 401 — ở mọi route', async () => {
    const q = await create();
    const seeker = await mkUser('quyen');
    const routes: [string, string][] = [
      ['get', '/admin/questions'],
      ['get', `/admin/questions/${q.id}`],
      ['post', '/admin/questions'],
      ['put', `/admin/questions/${q.id}`],
      ['patch', `/admin/questions/${q.id}/active`],
      ['post', `/admin/questions/${q.id}/verify`],
    ];
    for (const [m, p] of routes) {
      const call = (http() as unknown as Record<string, (p: string) => request.Test>)[m];
      await call(p).expect(401);
      await call(p).set(auth(seeker.token)).expect(403);
    }
    const detail = await as().get(`/admin/questions/${q.id}`).expect(200);
    expect(detail.body).toMatchObject({ id: q.id, active: false, verifiedAt: null, inUse: false });
    expect(detail.body.tests).toEqual([
      { input: 'cong-khai-1', expectedOutput: 'cong-khai-1', isHidden: false },
      { input: 'an-1', expectedOutput: 'an-1', isHidden: true },
    ]);
    expect(detail.body.languages).toEqual([
      { language: 'javascript', starterCode: '// khoi dau\n', referenceCode: '// ECHO-REF-BIMAT' },
      { language: 'python', starterCode: '# khoi dau\n', referenceCode: 'print(input())  # ECHO-REF-BIMAT' },
    ]);
  });

  it('tạo → tắt, chưa kiểm; bật → 400; chạy thử đúng → đã kiểm; bật → buổi mới bốc được; người tìm việc không thấy đáp án mẫu', async () => {
    const q = await create();
    expect(q).toMatchObject({ active: false, verifiedAt: null });
    const off = await as().patch(`/admin/questions/${q.id}/active`, { active: true }).expect(400);
    expect(off.body.message).toMatch(/Chạy thử đáp án/);

    runner.calls = [];
    const v = await as().post(`/admin/questions/${q.id}/verify`).expect(200);
    expect(v.body.ok).toBe(true);
    expect(v.body.verifiedAt).toEqual(expect.any(String));
    expect(v.body.languages.map((l: { language: string; passed: number; total: number }) => [l.language, l.passed, l.total])).toEqual([
      ['javascript', 2, 2],
      ['python', 2, 2],
    ]);
    expect(runner.calls.map((c) => c.inputs)).toEqual([
      ['cong-khai-1', 'an-1'],
      ['cong-khai-1', 'an-1'],
    ]);

    await as().patch(`/admin/questions/${q.id}/active`, { active: true }).expect(200);
    const s = await codeSession('boc');
    expect(s.res.status).toBe(201);
    const problem = await as(s.token).get(`/practice-sessions/${s.res.body.id}/problem`).expect(200);
    expect(problem.body.bodyMd).toBe('In lại input.\n\nVí dụ: nhập `abc` in `abc`.');
    expect(JSON.stringify(problem.body)).not.toMatch(/ECHO-REF-BIMAT/);
    // Tắt cho các test sau (mỗi test tự bật đề của mình).
    await as().patch(`/admin/questions/${q.id}/active`, { active: false }).expect(200);
  });

  it('chạy thử có test sai → không kiểm, trả input/mong đợi/thực tế; sửa nội dung sau khi kiểm → mất kiểm', async () => {
    const bad = content({
      languages: [
        { language: 'python', starterCode: '', referenceCode: 'print("sai")' },
        { language: 'javascript', starterCode: '', referenceCode: '// ECHO' },
      ],
    });
    const q = (await as().post('/admin/questions', bad).expect(201)).body as { id: string };
    const v = await as().post(`/admin/questions/${q.id}/verify`).expect(200);
    expect(v.body.ok).toBe(false);
    expect(v.body.verifiedAt).toBeNull();
    const py = v.body.languages.find((l: { language: string }) => l.language === 'python');
    expect(py).toMatchObject({ passed: 0, total: 2 });
    expect(py.results[1]).toMatchObject({ input: 'an-1', expectedOutput: 'an-1', stdout: 'sai\n', status: 'WRONG_ANSWER', isHidden: true });

    const fixed = { ...bad, languages: content().languages };
    await as().put(`/admin/questions/${q.id}`, fixed).expect(200);
    expect((await as().post(`/admin/questions/${q.id}/verify`).expect(200)).body.ok).toBe(true);
    const edited = await as().put(`/admin/questions/${q.id}`, { ...fixed, bodyMd: 'Đề đã sửa.' }).expect(200);
    expect(edited.body.verifiedAt).toBeNull();
    await as().patch(`/admin/questions/${q.id}/active`, { active: true }).expect(400);
  });

  it('đề đang được dùng: PUT 409, vẫn tắt được; buổi đang làm vẫn chạy được; tắt rồi thì buổi mới không bốc đề đó', async () => {
    const q = await readyQuestion();
    const s = await codeSession('dang-dung');
    expect(s.res.status).toBe(201);
    const detail = await as().get(`/admin/questions/${q.id}`).expect(200);
    expect(detail.body.inUse).toBe(true);
    const put = await as().put(`/admin/questions/${q.id}`, content()).expect(409);
    expect(put.body.message).toMatch(/đang có buổi làm/);
    await as().patch(`/admin/questions/${q.id}/active`, { active: false }).expect(200);
    await as(s.token).post(`/practice-sessions/${s.res.body.id}/runs`, { code: 'ECHO' }).expect(200);
    await as(s.token).get(`/practice-sessions/${s.res.body.id}/problem`).expect(200);
    // Buổi đang làm vẫn nộp được (chấm theo test hiện có) và xem lại được sau khi đề đã tắt.
    const submit = await as(s.token).post(`/practice-sessions/${s.res.body.id}/submit`, { code: 'ECHO' }).expect(200);
    expect(submit.body.total).toBeGreaterThan(0);
    expect(submit.body.passed).toBe(submit.body.total);
    await as(s.token).get(`/practice-sessions/${s.res.body.id}`).expect(200);
    const other = await codeSession('sau-khi-tat');
    expect(other.res.status).toBe(422);
  });

  it('danh sách: lọc theo loại và độ khó; có số test và trạng thái', async () => {
    const a = await create({ type: 'SQL', difficulty: 'HARD' });
    await create({ type: 'DEBUG', difficulty: 'HARD' });
    const list = await as().get('/admin/questions?type=SQL&difficulty=HARD').expect(200);
    const mine = (list.body as { id: string; trackSlugs: string[] }[]).filter((x) => x.trackSlugs.includes(slug));
    expect(mine.map((x) => x.id)).toEqual([a.id]);
    expect(mine[0]).toMatchObject({ type: 'SQL', difficulty: 'HARD', publicTests: 1, hiddenTests: 1, sessionCount: 0, active: false, inUse: false });
    expect(mine[0]).toMatchObject({ languages: ['javascript', 'python'] });
    expect(JSON.stringify(list.body)).not.toMatch(/ECHO-REF-BIMAT/);
    await as().get('/admin/questions?type=KHAC').expect(400);
  });

  it('validate → 400', async () => {
    const bad: Record<string, unknown>[] = [
      { tests: [] },
      { tests: [{ input: 'x', expectedOutput: 'x', isHidden: true }] },
      { tests: Array.from({ length: 21 }, (_, i) => ({ input: `${i}`, expectedOutput: `${i}`, isHidden: false })) },
      { languages: [] },
      {
        languages: [
          { language: 'python', starterCode: '', referenceCode: 'a' },
          { language: 'python', starterCode: '', referenceCode: 'b' },
        ],
      },
      { languages: [{ language: 'java', starterCode: '', referenceCode: 'a' }] },
      { languages: [{ language: 'python', starterCode: '', referenceCode: '' }] },
      { trackSlugs: ['khong-co-vi-tri-nay'] },
      { trackSlugs: [] },
      { levels: ['chuyen-gia'] },
      { title: '' },
      { bodyMd: 'x'.repeat(20_001) },
    ];
    for (const over of bad) {
      const res = await as().post('/admin/questions', content(over));
      expect(res.status, JSON.stringify(over).slice(0, 80)).toBe(400);
    }
    await as().get('/admin/questions/00000000-0000-4000-8000-000000000000').expect(404);
    await as().patch('/admin/questions/00000000-0000-4000-8000-000000000000/active', { active: false }).expect(404);
  });

  it('nhật ký FR-46: tạo, sửa, bật/tắt, chạy thử thành công ghi đúng loại; lỗi không ghi; không có nội dung', async () => {
    const before = await prisma.adminAuditLog.count({ where: { actorId: admin.id } });
    const q = await create({ title: `Đề bí mật ${stamp}` });
    await as().patch(`/admin/questions/${q.id}/active`, { active: true }).expect(400);
    await as().post(`/admin/questions/${q.id}/verify`).expect(200);
    await as().patch(`/admin/questions/${q.id}/active`, { active: true }).expect(200);
    await as().patch(`/admin/questions/${q.id}/active`, { active: false }).expect(200);
    await as().put(`/admin/questions/${q.id}`, content({ title: `Đề bí mật ${stamp} sửa` })).expect(200);
    const rows = await prisma.adminAuditLog.findMany({ where: { actorId: admin.id }, orderBy: { createdAt: 'asc' }, skip: before });
    expect(rows.map((r) => [r.action, r.targetType, r.targetId])).toEqual([
      ['QUESTION_CREATE', 'QUESTION', q.id],
      ['QUESTION_UPDATE', 'QUESTION', q.id],
      ['QUESTION_UPDATE', 'QUESTION', q.id],
      ['QUESTION_UPDATE', 'QUESTION', q.id],
      ['QUESTION_UPDATE', 'QUESTION', q.id],
    ]);
    expect(JSON.stringify(rows)).not.toMatch(/bí mật/);
  });
});
