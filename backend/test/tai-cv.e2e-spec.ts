import { readFileSync } from 'node:fs';
import path from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RetentionService } from '../src/retention/retention.service.js';
import { ResumeUploadLimiter } from '../src/resume/resume-upload-limiter.js';

/** specs/tai-cv (FR-38): tải CV, AI giả tách mục, kiểm tra/sửa/lưu, xóa. */
describe('Tải CV (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let retention: RetentionService;
  const stamp = Date.now();
  const password = 'Matkhau@123';
  const fixture = (f: string) => readFileSync(path.join(import.meta.dirname, 'fixtures', f));
  const PDF = fixture('cv-mau.pdf');
  const DOCX = fixture('cv-mau.docx');
  const IMAGE_PDF = fixture('cv-anh.pdf');
  /** Giới hạn tải lên mỗi giờ trong test (thật là 10) để kiểm 429 nhanh. */
  const LIMIT = 3;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ResumeUploadLimiter)
      .useValue(new ResumeUploadLimiter(LIMIT))
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    retention = mod.get(RetentionService);
    // practice.e2e tạm đẩy chi phí tháng quá trần (chạy song song): tách khỏi trần ở đây; chặn khi chạm trần đã có unit test
    // (ai.service.cv.spec.ts).
    vi.spyOn(mod.get(AiService), 'isOverBudget').mockResolvedValue(false);
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: 'taicv-e2e-' } }, select: { id: true } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'taicv-e2e-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function newUser(tag: string, opts: { verified?: boolean; consent?: boolean } = {}) {
    const res = await http()
      .post('/auth/register')
      .send({ email: `taicv-e2e-${tag}-${stamp}@test.vn`, name: `Người ${tag}`, password, ageConfirmed: true })
      .expect(201);
    const id = res.body.user.id as string;
    const token = res.body.accessToken as string;
    if (opts.verified !== false) await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date() } });
    if (opts.consent !== false) await http().post('/me/resume-consent').set(auth(token)).expect(200);
    return { id, token };
  }

  const upload = (token: string, buf: Buffer, name: string) =>
    http().post('/resumes').set(auth(token)).attach('file', buf, name);

  describe('POST /me/resume-consent', () => {
    it('ghi resume_consent_at', async () => {
      const u = await newUser('dongy', { consent: false });
      const res = await http().post('/me/resume-consent').set(auth(u.token)).expect(200);
      expect(typeof res.body.resumeConsentAt).toBe('string');
      const row = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      expect(row.resumeConsentAt).not.toBeNull();
    });
  });

  describe('POST /resumes', () => {
    it('PDF → 201: chữ đã ẩn email/số điện thoại, AI giả tách mục, chưa lưu; ghi ai_usage CV_EXTRACT', async () => {
      const u = await newUser('pdf');
      const res = await upload(u.token, PDF, 'CV Lan Tran.pdf').expect(201);
      expect(res.body).toMatchObject({ title: 'CV Lan Tran', confirmedAt: null });
      expect(res.body.text).toContain('Backend Developer');
      expect(res.body.text).not.toContain('lan.tran@devmail.vn');
      expect(res.body.text).not.toContain('0912 348 720');
      expect(res.body.text).toContain('[đã ẩn]');
      expect(res.body.extracted.skills).toEqual(expect.arrayContaining(['TypeScript', 'Docker', 'NestJS']));
      const usage = await prisma.aiUsage.findMany({ where: { userId: u.id } });
      expect(usage.map((r) => r.purpose)).toEqual(['CV_EXTRACT']);
      const row = await prisma.resume.findUniqueOrThrow({ where: { id: res.body.id } });
      expect(row.text).not.toContain('@');
    });

    it('tên file tiếng Việt giữ nguyên dấu làm tên CV', async () => {
      const u = await newUser('tenViet');
      const res = await upload(u.token, PDF, 'CV Trần Thị Lan – Backend.pdf').expect(201);
      expect(res.body.title).toBe('CV Trần Thị Lan – Backend');
    });

    it('DOCX tiếng Việt → 201, có trường title tùy chọn', async () => {
      const u = await newUser('docx');
      const res = await http()
        .post('/resumes')
        .set(auth(u.token))
        .field('title', '  CV backend  ')
        .attach('file', DOCX, 'cv.docx')
        .expect(201);
      expect(res.body.title).toBe('CV backend');
      expect(res.body.text).toContain('Kinh nghiệm: Thực tập sinh Node.js');
      expect(res.body.text).not.toMatch(/912 348 720|an\.nguyen@gmail\.com/);
      expect(res.body.extracted.education[0]).toMatch(/Bách khoa/);
    });

    it('chưa xác minh email → 403 EMAIL_NOT_VERIFIED; chưa đồng ý CV → 403 RESUME_CONSENT_REQUIRED; không gọi AI', async () => {
      const a = await newUser('chuaxm', { verified: false, consent: false });
      const r1 = await upload(a.token, PDF, 'cv.pdf').expect(403);
      expect(r1.body.code).toBe('EMAIL_NOT_VERIFIED');
      const b = await newUser('chuady', { consent: false });
      const r2 = await upload(b.token, PDF, 'cv.pdf').expect(403);
      expect(r2.body.code).toBe('RESUME_CONSENT_REQUIRED');
      expect(await prisma.aiUsage.count({ where: { userId: { in: [a.id, b.id] } } })).toBe(0);
    });

    it('thiếu file → 400; quá 2 MB → 413; ảnh đổi đuôi .pdf → 415; PDF không có chữ → 422', async () => {
      const u = await newUser('loi');
      await http().post('/resumes').set(auth(u.token)).expect(400);
      await upload(u.token, Buffer.concat([PDF, Buffer.alloc(2 * 1024 * 1024)]), 'to.pdf').expect(413);
      await upload(u.token, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]), 'anh.pdf').expect(415);
      const r = await upload(u.token, IMAGE_PDF, 'scan.pdf').expect(422);
      expect(r.body.message).toMatch(/ảnh/);
      await upload(u.token, Buffer.from('%PDF-1.4 hỏng'), 'hong.pdf').expect(422);
      expect(await prisma.resume.count({ where: { userId: u.id } })).toBe(0);
      expect(await prisma.aiUsage.count({ where: { userId: u.id } })).toBe(0);
    });

    it(`quá ${LIMIT} lần tải mỗi giờ → 429 (xóa đi tải lại vẫn tính)`, async () => {
      const u = await newUser('tanSuat');
      for (let i = 0; i < LIMIT; i++) {
        const r = await upload(u.token, PDF, `cv${i}.pdf`).expect(201);
        await http().delete(`/resumes/${r.body.id}`).set(auth(u.token)).expect(204);
      }
      await upload(u.token, PDF, 'thua.pdf').expect(429);
    });

    it('đã có 5 CV → 409', async () => {
      const u = await newUser('nam');
      await prisma.resume.createMany({
        data: Array.from({ length: 5 }, (_, i) => ({
          userId: u.id,
          title: `CV ${i}`,
          text: 'chữ',
          extracted: { summary: '', experience: [], projects: [], skills: [], education: [] },
        })),
      });
      await upload(u.token, PDF, 'thu6.pdf').expect(409);
    });
  });

  describe('GET / PATCH / DELETE', () => {
    it('danh sách không có chữ CV; chi tiết có; PATCH lưu (confirmedAt) và sửa tên', async () => {
      const u = await newUser('sua');
      const id = (await upload(u.token, PDF, 'cv.pdf').expect(201)).body.id as string;

      const list = await http().get('/resumes').set(auth(u.token)).expect(200);
      expect(list.body).toHaveLength(1);
      expect(list.body[0]).toMatchObject({ id, title: 'cv', confirmedAt: null });
      expect(list.body[0].text).toBeUndefined();

      const detail = await http().get(`/resumes/${id}`).set(auth(u.token)).expect(200);
      const extracted = { ...detail.body.extracted, skills: ['TypeScript', 'Go'], summary: 'Đã sửa.' };
      const saved = await http().patch(`/resumes/${id}`).set(auth(u.token)).send({ title: 'CV chính', extracted }).expect(200);
      expect(saved.body).toMatchObject({ title: 'CV chính', extracted: { summary: 'Đã sửa.', skills: ['TypeScript', 'Go'] } });
      expect(typeof saved.body.confirmedAt).toBe('string');
    });

    it('PATCH CV vừa bị xóa → 404 (không 500)', async () => {
      const u = await newUser('suaDaXoa');
      const id = (await upload(u.token, PDF, 'cv.pdf').expect(201)).body.id as string;
      await prisma.resume.delete({ where: { id } });
      const ok = { summary: '', experience: [], projects: [], skills: [], education: [] };
      await http().patch(`/resumes/${id}`).set(auth(u.token)).send({ extracted: ok }).expect(404);
    });

    it('PATCH sai khuôn → 400, không đổi', async () => {
      const u = await newUser('suaSai');
      const id = (await upload(u.token, PDF, 'cv.pdf').expect(201)).body.id as string;
      const bad = { summary: 'x', experience: [], projects: [], skills: ['a'.repeat(401)], education: [] };
      await http().patch(`/resumes/${id}`).set(auth(u.token)).send({ extracted: bad }).expect(400);
      await http().patch(`/resumes/${id}`).set(auth(u.token)).send({ title: '', extracted: { ...bad, skills: [] } }).expect(400);
      await http().patch(`/resumes/${id}`).set(auth(u.token)).send({}).expect(400);
      const row = await prisma.resume.findUniqueOrThrow({ where: { id } });
      expect(row.confirmedAt).toBeNull();
    });

    it('CV của người khác → 404 cho GET/PATCH/DELETE; id sai dạng → 400', async () => {
      const owner = await newUser('chu');
      const other = await newUser('khac');
      const id = (await upload(owner.token, PDF, 'cv.pdf').expect(201)).body.id as string;
      const ok = { summary: '', experience: [], projects: [], skills: [], education: [] };
      await http().get(`/resumes/${id}`).set(auth(other.token)).expect(404);
      await http().patch(`/resumes/${id}`).set(auth(other.token)).send({ extracted: ok }).expect(404);
      await http().delete(`/resumes/${id}`).set(auth(other.token)).expect(404);
      await http().get('/resumes/khong-phai-uuid').set(auth(owner.token)).expect(400);
      expect(await prisma.resume.count({ where: { id } })).toBe(1);
      const list = await http().get('/resumes').set(auth(other.token)).expect(200);
      expect(list.body).toEqual([]);
    });

    it('chưa đăng nhập → 401', async () => {
      await http().get('/resumes').expect(401);
    });
  });

  describe('Xóa dữ liệu', () => {
    it('DELETE /me/practice-data xóa cả CV', async () => {
      const u = await newUser('xoaHet');
      await upload(u.token, PDF, 'cv.pdf').expect(201);
      await http().delete('/me/practice-data').set(auth(u.token)).expect(204);
      expect(await prisma.resume.count({ where: { userId: u.id } })).toBe(0);
    });

    it('xóa tài khoản → CV mất theo', async () => {
      const u = await newUser('xoaTk');
      await upload(u.token, PDF, 'cv.pdf').expect(201);
      await http().delete('/me').set(auth(u.token)).send({ password }).expect(204);
      expect(await prisma.resume.count({ where: { userId: u.id } })).toBe(0);
    });

    it('job hằng ngày xóa CV không đổi quá 180 ngày, giữ CV mới', async () => {
      const u = await newUser('quaHan');
      const empty = { summary: '', experience: [], projects: [], skills: [], education: [] };
      const now = new Date();
      const old = await prisma.resume.create({ data: { userId: u.id, title: 'cũ', text: 'x', extracted: empty } });
      const fresh = await prisma.resume.create({ data: { userId: u.id, title: 'mới', text: 'x', extracted: empty } });
      // updated_at tự đặt bởi Prisma; đặt lùi bằng SQL để giả CV cũ.
      await prisma.$executeRaw`UPDATE resumes SET updated_at = ${new Date(now.getTime() - 181 * 86_400_000)} WHERE id = ${old.id}::uuid`;
      const result = await retention.purge(now);
      expect(result.resumes).toBeGreaterThanOrEqual(1);
      expect(await prisma.resume.findUnique({ where: { id: old.id } })).toBeNull();
      expect(await prisma.resume.findUnique({ where: { id: fresh.id } })).not.toBeNull();
    });
  });
});
