import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Spec don-dep-huong-cu T7 (tiêu chí 20–24): seed chạy lại được, không tạo tài khoản demo ở production.
// Không đụng DB dev: test tự tạo hai DB tạm cùng máy chủ Postgres (tên seed_e2e_<ngẫu nhiên>), migrate deploy, chạy seed
// bằng tiến trình con với env tự dựng (không kế thừa process.env), rồi DROP chính hai DB đó. Cần quyền CREATEDB
// (dev: user app; CI: user ci là chủ service postgres).

const THU_MUC_BACKEND = path.resolve(import.meta.dirname, '..');
const PRISMA_BIN = path.join(THU_MUC_BACKEND, 'node_modules', '.bin', 'prisma');
const GIOI_HAN_MS = 120_000;

interface KetQua {
  maThoat: number | null;
  stdout: string;
  stderr: string;
}

function urlCuaDb(goc: string, tenDb: string): string {
  const u = new URL(goc);
  u.pathname = `/${tenDb}`;
  return u.toString();
}

function chay(args: string[], env: Record<string, string>): Promise<KetQua> {
  return new Promise((resolve, reject) => {
    const moiTruong: NodeJS.ProcessEnv = { PATH: process.env.PATH ?? '', ...env };
    if (process.env.HOME !== undefined) moiTruong.HOME = process.env.HOME;
    const con = spawn(PRISMA_BIN, args, { cwd: THU_MUC_BACKEND, env: moiTruong, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    con.stdout.setEncoding('utf8');
    con.stderr.setEncoding('utf8');
    con.stdout.on('data', (d: string) => (stdout += d));
    con.stderr.on('data', (d: string) => (stderr += d));
    con.on('error', reject);
    con.on('close', (maThoat) => resolve({ maThoat, stdout, stderr }));
  });
}

async function demSeed(db: PrismaClient) {
  const [tracks, criteria, questions, demo] = await Promise.all([
    db.interviewTrack.count(),
    db.rubricCriterion.count(),
    db.question.count({ where: { title: 'Tổng hai số' } }),
    db.user.count({ where: { email: { endsWith: '@demo.vn' } } }),
  ]);
  return { tracks, criteria, questions, demo };
}

describe('Seed mới (e2e, DB tạm)', () => {
  const goc = process.env.DATABASE_URL;
  if (!goc) throw new Error('Thiếu DATABASE_URL cho e2e');
  const hauTo = randomBytes(4).toString('hex');
  const tenDev = `seed_e2e_${hauTo}_dev`;
  const tenProd = `seed_e2e_${hauTo}_prod`;
  const urlDev = urlCuaDb(goc, tenDev);
  const urlProd = urlCuaDb(goc, tenProd);
  const quanTri = new PrismaClient();
  let dbDev: PrismaClient;
  let dbProd: PrismaClient;

  beforeAll(async () => {
    await quanTri.$executeRawUnsafe(`CREATE DATABASE "${tenDev}"`);
    await quanTri.$executeRawUnsafe(`CREATE DATABASE "${tenProd}"`);
    for (const url of [urlDev, urlProd]) {
      const r = await chay(['migrate', 'deploy'], { DATABASE_URL: url });
      if (r.maThoat !== 0) throw new Error(`migrate deploy lỗi: ${r.stderr.slice(-500)}`);
    }
    dbDev = new PrismaClient({ datasourceUrl: urlDev });
    dbProd = new PrismaClient({ datasourceUrl: urlProd });
  }, GIOI_HAN_MS);

  afterAll(async () => {
    await dbDev?.$disconnect();
    await dbProd?.$disconnect();
    // Chỉ xóa hai DB do chính test này tạo (tên có hậu tố ngẫu nhiên).
    await quanTri.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${tenDev}" WITH (FORCE)`);
    await quanTri.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${tenProd}" WITH (FORCE)`);
    await quanTri.$disconnect();
  }, GIOI_HAN_MS);

  it('20. chạy hai lần liên tiếp: thoát 0 cả hai, số dòng không đổi (3 vị trí, 20 tiêu chí, 1 câu hỏi mẫu, 2 tài khoản demo)', async () => {
    const lan1 = await chay(['db', 'seed'], { DATABASE_URL: urlDev, NODE_ENV: 'development' });
    expect(lan1.maThoat, lan1.stderr).toBe(0);
    const sau1 = await demSeed(dbDev);
    const lan2 = await chay(['db', 'seed'], { DATABASE_URL: urlDev, NODE_ENV: 'development' });
    expect(lan2.maThoat, lan2.stderr).toBe(0);
    const sau2 = await demSeed(dbDev);
    expect(sau1).toEqual({ tracks: 3, criteria: 20, questions: 1, demo: 2 });
    expect(sau2).toEqual(sau1);
    expect(lan2.stdout).toContain(
      'Seed xong: 3 vị trí luyện tập, 20 tiêu chí (12 hỏi đáp, 8 vòng code), 12 đề vòng code, 2 tài khoản demo (mật khẩu dev Matkhau@123)',
    );
  }, GIOI_HAN_MS);

  it('20b. 12 đề vòng code (spec vong-code): đủ intern/fresher/junior, mỗi đề 2 ngôn ngữ, ≥ 3 test công khai, ≥ 5 test ẩn, 4 tiêu chí hỏi đáp + 4 tiêu chí vòng code mỗi vị trí', async () => {
    const de = await dbDev.question.findMany({
      where: { active: true, trackSlugs: { hasEvery: ['backend', 'frontend'] } },
      include: { templates: true, testCases: true },
    });
    expect(de).toHaveLength(12);
    for (const level of ['intern', 'fresher', 'junior']) expect(de.filter((q) => q.levels.includes(level)).length).toBeGreaterThanOrEqual(4);
    for (const q of de) {
      expect(q.templates.map((t) => t.language).sort()).toEqual(['javascript', 'python']);
      expect(q.testCases.filter((t) => !t.isHidden).length).toBeGreaterThanOrEqual(3);
      expect(q.testCases.filter((t) => t.isHidden).length).toBeGreaterThanOrEqual(5);
    }
    for (const slug of ['backend', 'frontend']) {
      const c = await dbDev.rubricCriterion.findMany({ where: { track: { slug } }, orderBy: { sortOrder: 'asc' } });
      expect(c.filter((x) => x.appliesTo === 'VERBAL').map((x) => x.key)).toEqual(['problem_solving', 'fundamentals', 'communication', 'experience_depth']);
      expect(c.filter((x) => x.appliesTo === 'CODE').map((x) => x.key)).toEqual(['code_correctness', 'code_problem_solving', 'code_quality', 'code_explanation']);
      expect(c).toHaveLength(8);
    }
  }, GIOI_HAN_MS);

  it('21. admin@demo.vn là ADMIN, timviec@demo.vn là JOB_SEEKER; cả hai đã xác minh email, xác nhận tuổi; timviec đã đồng ý dữ liệu', async () => {
    const admin = await dbDev.user.findUniqueOrThrow({ where: { email: 'admin@demo.vn' } });
    const timviec = await dbDev.user.findUniqueOrThrow({ where: { email: 'timviec@demo.vn' } });
    expect(admin.role).toBe('ADMIN');
    expect(timviec.role).toBe('JOB_SEEKER');
    for (const u of [admin, timviec]) {
      expect(u.emailVerifiedAt).not.toBeNull();
      expect(u.ageConfirmedAt).not.toBeNull();
    }
    expect(timviec.dataConsentAt).not.toBeNull();
  });

  it('22. seed.ts không còn tổ chức ("Công ty Demo")', () => {
    const src = readFileSync(path.join(THU_MUC_BACKEND, 'prisma', 'seed.ts'), 'utf8');
    expect(src).not.toContain('Công ty Demo');
    expect(src).not.toMatch(/organization|membership/i); // (vai-tro-cu) kiểm đã không còn
  });

  it('24. admin@demo.vn bị đổi về JOB_SEEKER và đổi mật khẩu → seed đặt lại ADMIN, giữ mật khẩu đã đổi', async () => {
    const hashMoi = 'hash-da-doi-boi-nguoi-dung';
    await dbDev.user.update({ where: { email: 'admin@demo.vn' }, data: { role: 'JOB_SEEKER', passwordHash: hashMoi } });
    await dbDev.user.update({ where: { email: 'timviec@demo.vn' }, data: { passwordHash: hashMoi } });
    const r = await chay(['db', 'seed'], { DATABASE_URL: urlDev, NODE_ENV: 'development' });
    expect(r.maThoat, r.stderr).toBe(0);
    const admin = await dbDev.user.findUniqueOrThrow({ where: { email: 'admin@demo.vn' } });
    const timviec = await dbDev.user.findUniqueOrThrow({ where: { email: 'timviec@demo.vn' } });
    expect(admin.role).toBe('ADMIN');
    expect(admin.passwordHash).toBe(hashMoi);
    expect(timviec.passwordHash).toBe(hashMoi);
  }, GIOI_HAN_MS);

  it('23. NODE_ENV=production: thoát 0, có vị trí và tiêu chí, không tạo tài khoản demo', async () => {
    const r = await chay(['db', 'seed'], { DATABASE_URL: urlProd, NODE_ENV: 'production' });
    expect(r.maThoat, r.stderr).toBe(0);
    expect(r.stdout).toContain('Bỏ qua tài khoản demo (NODE_ENV=production)');
    expect(r.stdout).not.toContain('Matkhau@123');
    expect(await demSeed(dbProd)).toEqual({ tracks: 3, criteria: 20, questions: 1, demo: 0 });
  }, GIOI_HAN_MS);

  // Sau review gộp (người dùng chốt 2026-12-15): chỉ development/test mới tạo tài khoản demo; trống hay giá trị khác thì không.
  // NODE_ENV: '' (không bỏ hẳn khóa): prisma.config.ts nạp backend/.env bằng dotenv, dotenv không ghi đè biến đã có, kể cả rỗng.
  // Chạy trên DB "prod": không có tài khoản demo trước đó, seed cấu hình chạy lại không đổi số, nên không phụ thuộc thứ tự test.
  it.each([
    ['trống', ''],
    ['chỉ có dấu cách', '  '],
    ['viết sai (Production)', 'Production'],
    ['giá trị lạ (staging)', 'staging'],
  ])('25. NODE_ENV %s: thoát 0, có cấu hình, không tạo tài khoản demo', async (_ten, giaTri) => {
    const r = await chay(['db', 'seed'], { DATABASE_URL: urlProd, NODE_ENV: giaTri });
    expect(r.maThoat, r.stderr).toBe(0);
    expect(r.stdout).toContain('Bỏ qua tài khoản demo');
    expect(r.stdout).not.toContain('Matkhau@123');
    expect(await demSeed(dbProd)).toEqual({ tracks: 3, criteria: 20, questions: 1, demo: 0 });
  }, GIOI_HAN_MS);

  it('26. NODE_ENV=test: tạo tài khoản demo (CI đặt NODE_ENV=test cho bước seed)', async () => {
    await dbProd.user.deleteMany({ where: { email: { endsWith: '@demo.vn' } } });
    const r = await chay(['db', 'seed'], { DATABASE_URL: urlProd, NODE_ENV: 'test' });
    expect(r.maThoat, r.stderr).toBe(0);
    expect(await demSeed(dbProd)).toEqual({ tracks: 3, criteria: 20, questions: 1, demo: 2 });
    await dbProd.user.deleteMany({ where: { email: { endsWith: '@demo.vn' } } });
  }, GIOI_HAN_MS);

  it('27. FR-21: quản trị đã sửa tên, tắt vị trí và tiêu chí → chạy lại seed giữ nguyên chỉnh sửa', async () => {
    const track = await dbDev.interviewTrack.findFirstOrThrow({ where: { slug: 'backend' } });
    const c = await dbDev.rubricCriterion.findFirstOrThrow({ where: { trackId: track.id, key: 'communication' } });
    await dbDev.interviewTrack.update({ where: { id: track.id }, data: { nameVi: 'Backend (đã sửa)', active: false } });
    await dbDev.rubricCriterion.update({
      where: { id: c.id },
      data: { nameVi: 'Giao tiếp (đã sửa)', description: 'Mô tả đã sửa', sortOrder: 99, active: false },
    });
    const r = await chay(['db', 'seed'], { DATABASE_URL: urlDev, NODE_ENV: 'development' });
    expect(r.maThoat, r.stderr).toBe(0);
    expect(await dbDev.interviewTrack.findUniqueOrThrow({ where: { id: track.id } })).toMatchObject({
      nameVi: 'Backend (đã sửa)',
      active: false,
    });
    expect(await dbDev.rubricCriterion.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({
      nameVi: 'Giao tiếp (đã sửa)',
      description: 'Mô tả đã sửa',
      sortOrder: 99,
      active: false,
    });
  }, GIOI_HAN_MS);

  it('28. FR-45: 12 đề sẵn có đủ đáp án mẫu (2 ngôn ngữ); đề quản trị đã sửa giữ nguyên khi chạy lại seed; thiếu đáp án thì bổ sung', async () => {
    expect(await dbDev.questionReference.count()).toBe(24);
    const q = await dbDev.question.findFirstOrThrow({ where: { title: 'Tổng hai số' }, include: { testCases: true } });
    await dbDev.question.update({ where: { id: q.id }, data: { bodyMd: 'Đề đã sửa', active: false } });
    await dbDev.testCase.deleteMany({ where: { questionId: q.id, isHidden: true } });
    await dbDev.questionReference.deleteMany({ where: { questionId: q.id, language: 'javascript' } });
    const r = await chay(['db', 'seed'], { DATABASE_URL: urlDev, NODE_ENV: 'development' });
    expect(r.maThoat, r.stderr).toBe(0);
    const after = await dbDev.question.findUniqueOrThrow({ where: { id: q.id }, include: { testCases: true, references: true } });
    expect(after).toMatchObject({ bodyMd: 'Đề đã sửa', active: false });
    expect(after.testCases.length).toBe(q.testCases.filter((t) => !t.isHidden).length);
    expect(after.references.map((x) => x.language).sort()).toEqual(['javascript', 'python']);
  }, GIOI_HAN_MS);

  it('28b. goc-luyen-tap: đề còn y bản gốc được đánh dấu đã kiểm đáp án (cả đề có từ trước); đề đã sửa thì không', async () => {
    const [goc, daSua] = await dbDev.question.findMany({ where: { active: true }, orderBy: { title: 'asc' }, take: 2 });
    expect(goc.verifiedAt).not.toBeNull();
    await dbDev.question.updateMany({ where: { id: { in: [goc.id, daSua.id] } }, data: { verifiedAt: null } });
    await dbDev.question.update({ where: { id: daSua.id }, data: { bodyMd: `${daSua.bodyMd} (đã sửa)` } });
    const r = await chay(['db', 'seed'], { DATABASE_URL: urlDev, NODE_ENV: 'development' });
    expect(r.maThoat, r.stderr).toBe(0);
    expect((await dbDev.question.findUniqueOrThrow({ where: { id: goc.id } })).verifiedAt).not.toBeNull();
    expect((await dbDev.question.findUniqueOrThrow({ where: { id: daSua.id } })).verifiedAt).toBeNull();
  }, GIOI_HAN_MS);

  it('29. FR-48: vị trí "Thiết kế hệ thống" (junior, 4 tiêu chí hỏi đáp riêng, có hướng dẫn); vị trí cũ không có hướng dẫn; chạy lại seed giữ chỉnh sửa', async () => {
    const t = await dbDev.interviewTrack.findFirstOrThrow({
      where: { industry: 'it', slug: 'thiet-ke-he-thong' },
      include: { criteria: { orderBy: { sortOrder: 'asc' } } },
    });
    expect(t).toMatchObject({ nameVi: 'Thiết kế hệ thống (Backend)', nameEn: 'System Design (Backend)', levels: ['junior'], active: true });
    expect(t.criteria.map((c) => [c.key, c.appliesTo])).toEqual([
      ['sd_requirements', 'VERBAL'],
      ['sd_estimation', 'VERBAL'],
      ['sd_components', 'VERBAL'],
      ['sd_bottlenecks', 'VERBAL'],
    ]);
    expect(t.criteria.map((c) => c.nameVi)).toEqual(['Làm rõ yêu cầu', 'Ước lượng quy mô', 'Chọn thành phần và đánh đổi', 'Xử lý điểm nghẽn']);
    expect(t.interviewerBrief).toMatch(/một bài/);
    for (const slug of ['backend', 'frontend']) {
      expect((await dbDev.interviewTrack.findFirstOrThrow({ where: { slug } })).interviewerBrief).toBeNull();
    }
    await dbDev.interviewTrack.update({ where: { id: t.id }, data: { interviewerBrief: 'Hướng dẫn đã sửa', active: false } });
    const r = await chay(['db', 'seed'], { DATABASE_URL: urlDev, NODE_ENV: 'development' });
    expect(r.maThoat, r.stderr).toBe(0);
    expect(await dbDev.interviewTrack.findUniqueOrThrow({ where: { id: t.id } })).toMatchObject({ interviewerBrief: 'Hướng dẫn đã sửa', active: false });
    expect(await dbDev.rubricCriterion.count({ where: { trackId: t.id } })).toBe(4);
  }, GIOI_HAN_MS);
});
