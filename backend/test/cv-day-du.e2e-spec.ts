import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AiProvider } from '../src/ai/ai.provider.js';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** specs/cv-day-du, giai đoạn 1: JD đã lưu, liên hệ, CV có cấu trúc. */
describe('CV đầy đủ GĐ 1 (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let ai: AiProvider;
  const prefix = `cvday-${randomUUID().slice(0, 8)}-`;
  const password = 'Matkhau@123';
  const PDF = readFileSync(path.join(import.meta.dirname, 'fixtures', 'cv-2-cot.pdf'));
  const OLD = { summary: 's', experience: ['Thực tập Node.js 6 tháng'], projects: ['API đặt hàng'], skills: ['Go'], education: ['ĐH A'] };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    ai = mod.get(AiProvider);
    vi.spyOn(mod.get(AiService), 'isOverBudget').mockResolvedValue(false);
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  let n = 0;
  async function newUser() {
    const res = await http()
      .post('/auth/register')
      .send({ email: `${prefix}${n++}@test.vn`, name: 'Người thử', password, ageConfirmed: true })
      .expect(201);
    const id = res.body.user.id as string;
    await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date(), resumeConsentAt: new Date() } });
    return { id, token: res.body.accessToken as string };
  }
  const jd = (over: object = {}) => ({ title: 'Backend Engineer (Go)', company: 'FinPay', jdText: 'Cần Go, Kafka, Redis.', ...over });
  const addJob = (token: string, over: object = {}) => http().post('/saved-jobs').set(auth(token)).send(jd(over));
  const oldResume = (userId: string) => prisma.resume.create({ data: { userId, title: 'CV cũ', text: 'chữ', extracted: OLD } });
  const upload = (token: string) => http().post('/resumes').set(auth(token)).attach('file', PDF, 'cv.pdf');

  describe('JD đã lưu', () => {
    it('thêm, xem (kèm số CV đã gắn), sửa, xóa; xóa JD thì CV về chưa gắn', async () => {
      const u = await newUser();
      const created = await addJob(u.token, { title: '  Backend Engineer (Go) ' }).expect(201);
      expect(created.body).toMatchObject({ title: 'Backend Engineer (Go)', company: 'FinPay', jdText: 'Cần Go, Kafka, Redis.', resumeCount: 0 });
      const id = created.body.id as string;
      const cv = await oldResume(u.id);
      const patched = await http().patch(`/resumes/${cv.id}`).set(auth(u.token)).send({ savedJobId: id }).expect(200);
      expect(patched.body.savedJob).toEqual({ id, title: 'Backend Engineer (Go)', company: 'FinPay' });
      // Gắn JD không phải là "đã kiểm tra CV".
      expect(patched.body.confirmedAt).toBeNull();
      expect((await http().get('/saved-jobs').set(auth(u.token)).expect(200)).body).toEqual([expect.objectContaining({ id, resumeCount: 1 })]);
      expect((await http().get('/resumes').set(auth(u.token)).expect(200)).body[0].savedJob).toMatchObject({ id });

      const edited = await http().patch(`/saved-jobs/${id}`).set(auth(u.token)).send(jd({ title: 'Go Dev', company: '' })).expect(200);
      expect(edited.body).toMatchObject({ title: 'Go Dev', company: null, resumeCount: 1 });

      await http().delete(`/saved-jobs/${id}`).set(auth(u.token)).expect(204);
      expect((await http().get(`/resumes/${cv.id}`).set(auth(u.token)).expect(200)).body.savedJob).toBeNull();
    });

    it('bỏ gắn bằng savedJobId null', async () => {
      const u = await newUser();
      const id = (await addJob(u.token).expect(201)).body.id as string;
      const cv = await oldResume(u.id);
      await http().patch(`/resumes/${cv.id}`).set(auth(u.token)).send({ savedJobId: id }).expect(200);
      const r = await http().patch(`/resumes/${cv.id}`).set(auth(u.token)).send({ savedJobId: null }).expect(200);
      expect(r.body.savedJob).toBeNull();
    });

    it('thiếu tên, thiếu JD, JD quá 5.000 ký tự → 400; JD thứ 11 → 409; chưa đăng nhập → 401', async () => {
      const u = await newUser();
      await addJob(u.token, { title: ' ' }).expect(400);
      await addJob(u.token, { jdText: '' }).expect(400);
      await addJob(u.token, { jdText: 'a'.repeat(5001) }).expect(400);
      await prisma.savedJob.createMany({ data: Array.from({ length: 10 }, (_, i) => ({ userId: u.id, title: `JD ${i}`, jdText: 'x' })) });
      await addJob(u.token).expect(409);
      await http().get('/saved-jobs').expect(401);
    });

    it('JD của người khác → 404 khi sửa, xóa, gắn vào CV', async () => {
      const owner = await newUser();
      const other = await newUser();
      const id = (await addJob(owner.token).expect(201)).body.id as string;
      const cv = await oldResume(other.id);
      await http().patch(`/saved-jobs/${id}`).set(auth(other.token)).send(jd()).expect(404);
      await http().delete(`/saved-jobs/${id}`).set(auth(other.token)).expect(404);
      await http().patch(`/resumes/${cv.id}`).set(auth(other.token)).send({ savedJobId: id }).expect(404);
      await http().patch(`/resumes/${cv.id}`).set(auth(other.token)).send({ savedJobId: 'khong-phai-uuid' }).expect(400);
      expect((await http().get('/saved-jobs').set(auth(other.token)).expect(200)).body).toEqual([]);
    });
  });

  describe('Tải CV: liên hệ và phần tách có cấu trúc', () => {
    it('email, điện thoại vào thẻ liên hệ, không có trong nội dung gửi AI, không có trong chữ CV đã lưu', async () => {
      const u = await newUser();
      const spy = vi.spyOn(ai, 'complete');
      const res = await upload(u.token).expect(201);
      const sent = spy.mock.calls.map(([req]) => JSON.stringify(req)).join('\n');
      spy.mockRestore();
      expect(res.body.contact).toMatchObject({ email: 'huyen.mau@vidu.test', phone: '0901 234 567' });
      expect(sent).toContain('Trần Thị Khánh Huyền');
      expect(sent).not.toMatch(/huyen\.mau@vidu\.test|0901 234 567/);
      expect(res.body.text).not.toMatch(/huyen\.mau@vidu\.test|0901 234 567/);
      expect(res.body.details).toMatchObject({ fullName: 'Trần Thị Khánh Huyền', experience: [] });
      expect(res.body.details.projects[0].name).toMatch(/GymFlow/);
    });

    it('đồng ý theo nội dung cũ (chưa nói tới lưu liên hệ) → hỏi lại 403 RESUME_CONSENT_REQUIRED', async () => {
      const u = await newUser();
      await prisma.user.update({ where: { id: u.id }, data: { resumeConsentAt: new Date('2026-12-20T00:00:00Z') } });
      expect((await upload(u.token).expect(403)).body.code).toBe('RESUME_CONSENT_REQUIRED');
    });
  });

  describe('Kiểm tra và lưu', () => {
    it('CV khuôn cũ mở ra có details, contact trống; lưu details thì các dòng cũ được ghép lại', async () => {
      const u = await newUser();
      const cv = await oldResume(u.id);
      const got = (await http().get(`/resumes/${cv.id}`).set(auth(u.token)).expect(200)).body;
      expect(got.details.experience).toEqual([{ company: '', role: '', period: '', bullets: ['Thực tập Node.js 6 tháng'], check: null }]);
      expect(got.contact).toEqual({ email: '', phone: '', location: '', link: '' });

      const details = { ...got.details, experience: [{ company: 'ABC', role: 'Thực tập', period: '2025', bullets: ['Viết API'], check: null }] };
      const contact = { email: 'a@vidu.test', phone: '0900 000 001', location: 'Hà Nội', link: 'github.com/a' };
      const saved = await http().patch(`/resumes/${cv.id}`).set(auth(u.token)).send({ title: 'Mới', details, contact }).expect(200);
      expect(saved.body).toMatchObject({ title: 'Mới', details, contact });
      expect(saved.body.confirmedAt).not.toBeNull();
      expect(saved.body.extracted.experience).toEqual(['Thực tập tại ABC (2025): Viết API']);
      expect(saved.body.extracted.projects).toEqual(['API đặt hàng']);
    });

    it('khuôn cũ (extracted) vẫn lưu được; details hoặc contact sai → 400, không đổi', async () => {
      const u = await newUser();
      const cv = await oldResume(u.id);
      const r = await http().patch(`/resumes/${cv.id}`).set(auth(u.token)).send({ extracted: { ...OLD, projects: ['Dự án B'] } }).expect(200);
      expect(r.body.details.projects).toEqual([expect.objectContaining({ name: 'Dự án B' })]);
      const { details } = r.body;
      await http().patch(`/resumes/${cv.id}`).set(auth(u.token)).send({ details: { ...details, skills: 'x' } }).expect(400);
      await http().patch(`/resumes/${cv.id}`).set(auth(u.token)).send({ details, contact: { phone: 1 } }).expect(400);
      const row = await prisma.resume.findUniqueOrThrow({ where: { id: cv.id } });
      expect(row.contact).toBeNull();
    });
  });

  describe('Xóa dữ liệu', () => {
    it('xóa dữ liệu luyện tập và xóa tài khoản: JD, CV (gồm liên hệ) mất', async () => {
      const u = await newUser();
      await addJob(u.token).expect(201);
      await oldResume(u.id);
      await http().delete('/me/practice-data').set(auth(u.token)).expect(204);
      expect(await prisma.savedJob.count({ where: { userId: u.id } })).toBe(0);
      expect(await prisma.resume.count({ where: { userId: u.id } })).toBe(0);
      await addJob(u.token).expect(201);
      await http().delete('/me').set(auth(u.token)).send({ password }).expect(204);
      expect(await prisma.savedJob.count({ where: { userId: u.id } })).toBe(0);
    });
  });
});
