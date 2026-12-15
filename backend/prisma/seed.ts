import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient, QuestionType, type Difficulty, type UserRole } from '@prisma/client';
import argon2 from 'argon2';
import { nodeEnvOf } from '../src/config/env-check.js';

// Seed chia hai phần (spec don-dep-huong-cu mục 4.2):
// 1. Dữ liệu cấu hình (vị trí, tiêu chí, câu hỏi mẫu): mọi môi trường, kể cả production (GET /tracks cần).
// 2. Tài khoản demo: chỉ khi NODE_ENV là development hoặc test (chốt sau review 2026-12-15). Chạy lại không nhân đôi.

const prisma = new PrismaClient();

/** Mật khẩu chỉ dùng cho dev/CI (công khai trong repo); e2e đăng nhập bằng mật khẩu này. */
const DEV_PASSWORD = 'Matkhau@123';

const DEMO_ACCOUNTS: { email: string; name: string; role: UserRole; consent: boolean }[] = [
  { email: 'admin@demo.vn', name: 'Quản trị Demo', role: 'ADMIN', consent: false },
  { email: 'timviec@demo.vn', name: 'Người tìm việc Demo', role: 'JOB_SEEKER', consent: true },
];

/** Một đề trong `de-mau.json` (sinh bằng `scripts/sinh-de-mau.py`; đáp án lấy từ lời giải mẫu). */
interface DeMau {
  slug: string;
  title: string;
  levels: string[];
  difficulty: Difficulty;
  tags: string[];
  bodyMd: string;
  solutionMd: string;
  templates: Record<'python' | 'javascript', string>;
  tests: { input: string; expectedOutput: string; isHidden: boolean }[];
}

function loadDeMau(): DeMau[] {
  return JSON.parse(readFileSync(path.join(import.meta.dirname, 'de-mau.json'), 'utf8')) as DeMau[];
}

/** Spec vong-code: 12 đề cho backend và frontend. Tìm trùng theo tiêu đề; chạy lại thì cập nhật, không nhân đôi. */
async function seedCodeProblems() {
  for (const d of loadDeMau()) {
    const data = {
      title: d.title,
      bodyMd: d.bodyMd,
      type: QuestionType.ALGORITHM,
      difficulty: d.difficulty,
      tags: d.tags,
      solutionMd: d.solutionMd,
      trackSlugs: ['backend', 'frontend'],
      levels: d.levels,
      active: true,
    };
    const templates = Object.entries(d.templates).map(([language, starterCode]) => ({ language, starterCode }));
    const testCases = d.tests.map((t, i) => ({ ...t, sortOrder: i }));
    const exists = await prisma.question.findFirst({ where: { title: d.title }, select: { id: true } });
    if (!exists) {
      await prisma.question.create({ data: { ...data, templates: { create: templates }, testCases: { create: testCases } } });
      continue;
    }
    await prisma.$transaction([
      prisma.questionTemplate.deleteMany({ where: { questionId: exists.id } }),
      prisma.testCase.deleteMany({ where: { questionId: exists.id } }),
      prisma.question.update({
        where: { id: exists.id },
        data: { ...data, templates: { create: templates }, testCases: { create: testCases } },
      }),
    ]);
  }
}

/**
 * Spec goi-tra-phi: hai gói. Chạy lại thì cập nhật giá/lượt theo đây (đơn đã tạo giữ số tiền riêng nên không ảnh hưởng).
 * FREE không có daily_limit: lượt miễn phí đọc PRACTICE_DAILY_LIMIT (FR-05).
 */
async function seedPlans() {
  const plans = [
    { code: 'FREE', name: 'Miễn phí', priceVnd: 0, days: 0, dailyLimit: null },
    { code: 'PRO_30', name: 'Pro 30 ngày', priceVnd: 99000, days: 30, dailyLimit: 10 },
  ];
  for (const p of plans) {
    await prisma.plan.upsert({ where: { code: p.code }, update: p, create: p });
  }
}

async function seedConfig() {
  await seedPlans();
  await seedCodeProblems();

  // Cấu hình luyện tập: ngành IT, vị trí backend/frontend, mỗi vị trí 4 tiêu chí (thang 1–4).
  const criteria = [
    { key: 'problem_solving', nameVi: 'Giải quyết vấn đề', nameEn: 'Problem solving',
      description: 'Phân tích yêu cầu, chia nhỏ vấn đề, cân nhắc phương án và đánh đổi.' },
    { key: 'fundamentals', nameVi: 'Kiến thức nền', nameEn: 'Fundamentals',
      description: 'Hiểu đúng khái niệm cốt lõi của vị trí, giải thích được vì sao.' },
    { key: 'communication', nameVi: 'Giao tiếp', nameEn: 'Communication',
      description: 'Trả lời có cấu trúc, rõ ràng, đúng trọng tâm câu hỏi.' },
    { key: 'experience_depth', nameVi: 'Độ sâu kinh nghiệm', nameEn: 'Depth of experience',
      description: 'Ví dụ cụ thể từ dự án thật, nói được vai trò và kết quả của bản thân.' },
  ];
  // Spec vong-code: tiêu chí riêng cho buổi CODE (khóa khác tiêu chí hỏi đáp vì khóa duy nhất theo vị trí).
  const codeCriteria = [
    { key: 'code_correctness', nameVi: 'Đúng đắn', nameEn: 'Correctness',
      description: 'Code chạy đúng, qua các test kể cả trường hợp biên; biết vì sao test chưa đạt.' },
    { key: 'code_problem_solving', nameVi: 'Giải quyết vấn đề', nameEn: 'Problem solving',
      description: 'Chọn cách giải hợp lý, nói được độ phức tạp thời gian và bộ nhớ, biết cách cải thiện.' },
    { key: 'code_quality', nameVi: 'Chất lượng code', nameEn: 'Code quality',
      description: 'Tên biến rõ, cấu trúc gọn, dễ đọc, không lặp thừa.' },
    { key: 'code_explanation', nameVi: 'Giải thích', nameEn: 'Explanation',
      description: 'Giải thích cách làm rõ ràng, trả lời đúng trọng tâm câu hỏi về code.' },
  ];
  for (const t of [
    { slug: 'backend', nameVi: 'Lập trình viên Backend', nameEn: 'Backend Developer' },
    { slug: 'frontend', nameVi: 'Lập trình viên Frontend', nameEn: 'Frontend Developer' },
  ]) {
    const track = await prisma.interviewTrack.upsert({
      where: { industry_slug: { industry: 'it', slug: t.slug } },
      update: { nameVi: t.nameVi, nameEn: t.nameEn },
      create: { industry: 'it', ...t, levels: ['intern', 'fresher', 'junior'] },
    });
    for (const [i, c] of criteria.entries()) {
      await prisma.rubricCriterion.upsert({
        where: { trackId_key: { trackId: track.id, key: c.key } },
        update: { ...c, sortOrder: i, appliesTo: 'VERBAL' },
        create: { trackId: track.id, ...c, sortOrder: i, appliesTo: 'VERBAL' },
      });
    }
    for (const [i, c] of codeCriteria.entries()) {
      const sortOrder = criteria.length + i;
      await prisma.rubricCriterion.upsert({
        where: { trackId_key: { trackId: track.id, key: c.key } },
        update: { ...c, sortOrder, appliesTo: 'CODE' },
        create: { trackId: track.id, ...c, sortOrder, appliesTo: 'CODE' },
      });
    }
  }
}

async function seedDemoAccounts() {
  const passwordHash = await argon2.hash(DEV_PASSWORD);
  const now = new Date();
  for (const a of DEMO_ACCOUNTS) {
    await prisma.user.upsert({
      where: { email: a.email },
      // Đặt lại vai trò (DB dev cũ chuyển đúng), không đặt lại mật khẩu người dùng đã đổi.
      update: { role: a.role },
      create: {
        email: a.email,
        name: a.name,
        role: a.role,
        passwordHash,
        emailVerifiedAt: now,
        ageConfirmedAt: now,
        dataConsentAt: a.consent ? now : null,
      },
    });
  }
}

async function main() {
  await seedConfig();
  // Mở theo danh sách cho phép (đóng an toàn): chỉ development/test tạo tài khoản demo (ADMIN, mật khẩu công khai).
  // Trống, viết sai (Production) hay giá trị lạ đều bỏ qua: chạy seed lên DB production từ shell thiếu NODE_ENV không tạo ADMIN.
  const nodeEnv = nodeEnvOf(process.env);
  if (nodeEnv !== 'development' && nodeEnv !== 'test') {
    console.log(
      nodeEnv === 'production'
        ? 'Bỏ qua tài khoản demo (NODE_ENV=production)'
        : 'Bỏ qua tài khoản demo (NODE_ENV trống hoặc không hợp lệ; đặt NODE_ENV=development để tạo)',
    );
    console.log('Seed xong: 2 vị trí luyện tập, 16 tiêu chí (8 hỏi đáp, 8 vòng code), 12 đề vòng code');
    return;
  }
  await seedDemoAccounts();
  console.log(`Seed xong: 2 vị trí luyện tập, 16 tiêu chí (8 hỏi đáp, 8 vòng code), 12 đề vòng code, 2 tài khoản demo (mật khẩu dev ${DEV_PASSWORD})`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
