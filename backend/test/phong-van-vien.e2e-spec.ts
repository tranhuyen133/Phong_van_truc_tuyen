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

/** specs/khong-gian-phong-van-vien, giai đoạn 1: cấp vai trò và ngân hàng câu hỏi cho phỏng vấn viên. Runner giả in lại input. */
const echo: CodeRunner = {
  run: async (_l: string, code: string, inputs: string[]): Promise<RunResult[]> =>
    inputs.map((input) => ({ status: 'OK', stdout: code.includes('ECHO') ? `${input}\n` : 'sai\n', stderr: '', timeMs: 1, truncated: false })),
};

type RoleName = 'ADMIN' | 'JOB_SEEKER' | 'INTERVIEWER';
interface U {
  id: string;
  email: string;
  token: string;
}

describe('Phỏng vấn viên, giai đoạn 1 (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  const stamp = Date.now();
  const prefix = `pvv-e2e-${stamp}`;
  const slug = `e2e-pvv-${stamp}`;
  let trackId = '';
  let admin: U;
  let interviewer: U;
  let seeker: U;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CODE_RUNNER)
      .useValue(echo)
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async (_m: MailMessage) => undefined })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);
    trackId = (
      await prisma.interviewTrack.create({ data: { industry: `e2e-pvv-${stamp}`, slug, nameVi: 'PVV e2e', nameEn: 'PVV e2e', levels: ['intern'] } })
    ).id;
    admin = await mkUser('admin', 'ADMIN');
    interviewer = await mkUser('pvv', 'INTERVIEWER');
    seeker = await mkUser('nguoitimviec', 'JOB_SEEKER');
  });

  afterAll(async () => {
    const ids = (await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } })).map((u) => u.id);
    await prisma.adminAuditLog.deleteMany({ where: { actorId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.question.deleteMany({ where: { trackSlugs: { has: slug } } });
    await prisma.interviewTrack.delete({ where: { id: trackId } });
    await app.close();
  });

  async function mkUser(tag: string, role: RoleName, verified = true): Promise<U> {
    const email = `${prefix}-${tag}@test.vn`;
    const u = await prisma.user.create({
      data: { email, name: `Tên ${tag}`, passwordHash: 'x', role, emailVerifiedAt: verified ? new Date() : null },
    });
    return { id: u.id, email, token: await jwt.signAsync({ sub: u.id, email }) };
  }

  const http = () => request(app.getHttpServer());
  const auth = (u: U) => ({ Authorization: `Bearer ${u.token}` });
  const roleOf = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id }, select: { role: true } })).role;
  const audits = (targetId: string) => prisma.adminAuditLog.findMany({ where: { targetId }, orderBy: { createdAt: 'asc' } });
  const content = (over: Record<string, unknown> = {}) => ({
    title: 'Đề của phỏng vấn viên',
    bodyMd: 'In lại input.',
    type: 'ALGORITHM',
    difficulty: 'EASY',
    tags: ['chuỗi'],
    trackSlugs: [slug],
    levels: ['intern'],
    languages: [{ language: 'python', starterCode: '', referenceCode: 'ECHO' }],
    tests: [
      { input: '1', expectedOutput: '1', isHidden: false },
      { input: '2', expectedOutput: '2', isHidden: true },
    ],
    ...over,
  });
  const create = async (over: Record<string, unknown> = {}) =>
    (await http().post('/interviewer/questions').set(auth(interviewer)).send(content(over)).expect(201)).body as { id: string; active: boolean };

  describe('quyền', () => {
    it('người tìm việc gọi /interviewer/questions → 403; chưa đăng nhập → 401; ADMIN → 403', async () => {
      await http().get('/interviewer/questions').set(auth(seeker)).expect(403);
      await http().get('/interviewer/questions').set(auth(admin)).expect(403);
      await http().get('/interviewer/questions').expect(401);
    });

    it('phỏng vấn viên gọi API quản trị và API luyện tập → 403', async () => {
      for (const path of ['/admin/questions', '/admin/tracks', '/admin/interviewers', '/admin/audit-logs', '/practice-sessions', '/notifications']) {
        await http().get(path).set(auth(interviewer)).expect(403);
      }
      await http().post('/admin/interviewers').set(auth(interviewer)).send({ email: seeker.email }).expect(403);
      expect(await roleOf(seeker.id)).toBe('JOB_SEEKER');
    });

    it('đăng ký công khai kèm role INTERVIEWER không tạo được phỏng vấn viên', async () => {
      const email = `${prefix}-tukhai@test.vn`;
      const r = await http()
        .post('/auth/register')
        .send({ email, name: 'Tự khai', password: 'MatKhau-e2e-123', ageConfirmed: true, role: 'INTERVIEWER' });
      const u = await prisma.user.findUnique({ where: { email }, select: { role: true } });
      expect([201, 400]).toContain(r.status);
      expect(u?.role ?? 'JOB_SEEKER').toBe('JOB_SEEKER');
    });
  });

  describe('cấp và thu hồi vai trò', () => {
    it('cấp theo email: đổi vai trò, có hiệu lực ngay với token cũ, ghi đúng một dòng nhật ký; cấp lại không ghi thêm', async () => {
      const u = await mkUser('cap', 'JOB_SEEKER');
      await http().get('/interviewer/questions').set(auth(u)).expect(403);
      const r = await http().post('/admin/interviewers').set(auth(admin)).send({ email: `  ${u.email.toUpperCase()} ` }).expect(201);
      expect(r.body).toEqual({ id: u.id, name: 'Tên cap', emailMasked: 'pv***@test.vn' });
      await http().get('/interviewer/questions').set(auth(u)).expect(200);
      await http().post('/admin/interviewers').set(auth(admin)).send({ email: u.email }).expect(201);
      expect(await audits(u.id)).toMatchObject([{ actorId: admin.id, action: 'USER_ROLE_CHANGE', targetType: 'USER' }]);
    });

    it('danh sách có phỏng vấn viên, email bị che, không lộ email đầy đủ', async () => {
      const r = await http().get('/admin/interviewers').set(auth(admin)).expect(200);
      expect(r.body).toContainEqual({ id: interviewer.id, name: 'Tên pvv', emailMasked: 'pv***@test.vn' });
      expect(JSON.stringify(r.body)).not.toContain(interviewer.email);
      expect((r.body as { id: string }[]).some((x) => x.id === seeker.id)).toBe(false);
    });

    it('không có tài khoản → 404; tài khoản ADMIN → 409; chưa xác minh email → 400; email sai dạng → 400', async () => {
      const chua = await mkUser('chuaxacminh', 'JOB_SEEKER', false);
      const post = (email: string) => http().post('/admin/interviewers').set(auth(admin)).send({ email });
      await post(`${prefix}-khongco@test.vn`).expect(404);
      await post(admin.email).expect(409);
      await post(chua.email).expect(400);
      await post('abc').expect(400);
      expect(await roleOf(admin.id)).toBe('ADMIN');
      expect(await roleOf(chua.id)).toBe('JOB_SEEKER');
    });

    it('thu hồi: về JOB_SEEKER, mất quyền ngay, tài khoản và buổi luyện cũ còn nguyên, có nhật ký', async () => {
      const u = await mkUser('thuhoi', 'INTERVIEWER');
      await prisma.practiceSession.create({
        data: { userId: u.id, trackId, level: 'intern', language: 'vi', mainQuestionCount: 3, status: 'COMPLETED' },
      });
      await http().delete(`/admin/interviewers/${u.id}`).set(auth(admin)).expect(204);
      expect(await roleOf(u.id)).toBe('JOB_SEEKER');
      await http().get('/interviewer/questions').set(auth(u)).expect(403);
      expect(await prisma.practiceSession.count({ where: { userId: u.id } })).toBe(1);
      expect(await audits(u.id)).toMatchObject([{ action: 'USER_ROLE_CHANGE' }]);
    });

    it('thu hồi người không phải phỏng vấn viên (kể cả ADMIN) → 404, vai trò không đổi', async () => {
      await http().delete(`/admin/interviewers/${seeker.id}`).set(auth(admin)).expect(404);
      await http().delete(`/admin/interviewers/${admin.id}`).set(auth(admin)).expect(404);
      expect(await roleOf(admin.id)).toBe('ADMIN');
    });
  });

  describe('ngân hàng câu hỏi', () => {
    it('tạo (luôn tắt), xem đủ, sửa, chạy thử đáp án; ghi nhật ký', async () => {
      const q = await create();
      expect(q.active).toBe(false);
      const d = await http().get(`/interviewer/questions/${q.id}`).set(auth(interviewer)).expect(200);
      expect(d.body.tests).toHaveLength(2);
      expect(d.body.languages[0].referenceCode).toBe('ECHO');
      const put = await http().put(`/interviewer/questions/${q.id}`).set(auth(interviewer)).send(content({ title: 'Đã sửa' })).expect(200);
      expect(put.body.title).toBe('Đã sửa');
      const v = await http().post(`/interviewer/questions/${q.id}/verify`).set(auth(interviewer)).expect(200);
      expect(v.body.ok).toBe(true);
      expect((await audits(q.id)).map((a) => a.action)).toEqual(['QUESTION_CREATE', 'QUESTION_UPDATE', 'QUESTION_UPDATE']);
    });

    it('sửa đề đang bật → 403, nội dung không đổi; ADMIN vẫn sửa được', async () => {
      const q = await create({ title: 'Đang bật' });
      await prisma.question.update({ where: { id: q.id }, data: { active: true, verifiedAt: new Date() } });
      const r = await http().put(`/interviewer/questions/${q.id}`).set(auth(interviewer)).send(content({ title: 'Lén sửa' })).expect(403);
      expect(r.body.message).toBe('Đề đang bật cho người tìm việc luyện, chỉ quản trị viên sửa được.');
      expect((await prisma.question.findUniqueOrThrow({ where: { id: q.id } })).title).toBe('Đang bật');
      await http().put(`/admin/questions/${q.id}`).set(auth(admin)).send(content({ title: 'Quản trị sửa' })).expect(200);
    });

    it('không có route bật/tắt cho phỏng vấn viên', async () => {
      const q = await create();
      await http().patch(`/interviewer/questions/${q.id}/active`).set(auth(interviewer)).send({ active: true }).expect(404);
    });

    it('correctRate tính theo lần nộp cuối của mỗi buổi; chạy thử không tính; chưa nộp thì null', async () => {
      const q = await create({ title: 'Tỷ lệ' });
      const chuaNop = await create({ title: 'Chưa ai nộp' });
      const buoi = async (runs: { kind: 'RUN' | 'SUBMIT'; passed: number }[]) => {
        const s = await prisma.practiceSession.create({
          data: { userId: seeker.id, trackId, level: 'intern', language: 'vi', mainQuestionCount: 3, mode: 'CODE', status: 'COMPLETED', questionId: q.id },
        });
        for (const [i, r] of runs.entries()) {
          await prisma.codeRun.create({
            data: { sessionId: s.id, language: 'python', code: 'x', total: 2, results: [], createdAt: new Date(stamp + i * 1000), ...r },
          });
        }
      };
      await buoi([{ kind: 'SUBMIT', passed: 1 }, { kind: 'SUBMIT', passed: 2 }]); // sai rồi đúng → đúng
      await buoi([{ kind: 'SUBMIT', passed: 2 }, { kind: 'SUBMIT', passed: 0 }]); // đúng rồi sai → sai
      await buoi([{ kind: 'SUBMIT', passed: 1 }]); // sai
      await buoi([{ kind: 'RUN', passed: 2 }]); // chỉ chạy thử → không tính
      const list = (await http().get('/interviewer/questions').set(auth(interviewer)).expect(200)).body as {
        id: string;
        correctRate: number | null;
        sessionCount: number;
      }[];
      expect(list.find((x) => x.id === q.id)).toMatchObject({ correctRate: 33, sessionCount: 4 });
      expect(list.find((x) => x.id === chuaNop.id)).toMatchObject({ correctRate: null, sessionCount: 0 });
    });

    it('API quản trị không đổi: danh sách /admin/questions không có correctRate', async () => {
      const r = await http().get('/admin/questions').set(auth(admin)).expect(200);
      expect((r.body as object[]).every((x) => !('correctRate' in x))).toBe(true);
    });
  });
});
