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
  /** Đáp án mẫu (FR-45: lưu vào `question_references`; người luyện chỉ thấy ở nhận xét buổi code đã xong). */
  reference: Record<'python' | 'javascript', string>;
  tests: { input: string; expectedOutput: string; isHidden: boolean }[];
}

function loadDeMau(): DeMau[] {
  return JSON.parse(readFileSync(path.join(import.meta.dirname, 'de-mau.json'), 'utf8')) as DeMau[];
}

/**
 * Đề đã có từ trước khi có cột `verified_at`: đánh dấu đã kiểm chỉ khi đề, test và đáp án còn y như de-mau.json
 * (quản trị viên đã sửa thì phải tự bấm "Chạy thử đáp án").
 */
async function markVerifiedIfOriginal(id: string, d: DeMau) {
  const q = await prisma.question.findUniqueOrThrow({
    where: { id },
    include: { references: true, testCases: { orderBy: { sortOrder: 'asc' } } },
  });
  const same =
    q.verifiedAt === null &&
    q.bodyMd === d.bodyMd &&
    q.references.length === Object.keys(d.reference).length &&
    q.references.every((r) => r.code === d.reference[r.language as 'python' | 'javascript']) &&
    q.testCases.length === d.tests.length &&
    q.testCases.every((t, i) => t.input === d.tests[i].input && t.expectedOutput === d.tests[i].expectedOutput && t.isHidden === d.tests[i].isHidden);
  if (same) await prisma.question.updateMany({ where: { id, updatedAt: q.updatedAt }, data: { verifiedAt: new Date() } });
}

/**
 * Spec vong-code: 12 đề cho backend và frontend. Tìm trùng theo tiêu đề.
 * FR-45: đề đã có thì không ghi đè (quản trị viên có thể đã sửa trên trang `/quan-tri/de`); chỉ bổ sung đáp án mẫu còn thiếu.
 */
async function seedCodeProblems() {
  for (const d of loadDeMau()) {
    const references = Object.entries(d.reference).map(([language, code]) => ({ language, code }));
    const exists = await prisma.question.findFirst({ where: { title: d.title }, select: { id: true } });
    if (exists) {
      for (const r of references) {
        await prisma.questionReference.upsert({
          where: { questionId_language: { questionId: exists.id, language: r.language } },
          update: {},
          create: { questionId: exists.id, ...r },
        });
      }
      await markVerifiedIfOriginal(exists.id, d);
      continue;
    }
    await prisma.question.create({
      data: {
        title: d.title,
        bodyMd: d.bodyMd,
        type: QuestionType.ALGORITHM,
        difficulty: d.difficulty,
        tags: d.tags,
        solutionMd: d.solutionMd,
        trackSlugs: ['backend', 'frontend'],
        levels: d.levels,
        active: true,
        // Đáp án trong de-mau.json qua mọi test trên sandbox thật (`test:sandbox`, test/de-mau.sandbox-spec.ts).
        verifiedAt: new Date(),
        templates: { create: Object.entries(d.templates).map(([language, starterCode]) => ({ language, starterCode })) },
        references: { create: references },
        testCases: { create: d.tests.map((t, i) => ({ ...t, sortOrder: i })) },
      },
    });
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
      // FR-21: chỉ tạo khi chưa có; không ghi đè chỉnh sửa của quản trị viên.
      update: {},
      create: { industry: 'it', ...t, levels: ['intern', 'fresher', 'junior'] },
    });
    for (const [i, c] of criteria.entries()) {
      await prisma.rubricCriterion.upsert({
        where: { trackId_key: { trackId: track.id, key: c.key } },
        update: {},
        create: { trackId: track.id, ...c, sortOrder: i, appliesTo: 'VERBAL' },
      });
    }
    for (const [i, c] of codeCriteria.entries()) {
      const sortOrder = criteria.length + i;
      await prisma.rubricCriterion.upsert({
        where: { trackId_key: { trackId: track.id, key: c.key } },
        update: {},
        create: { trackId: track.id, ...c, sortOrder, appliesTo: 'CODE' },
      });
    }
  }
  await seedSystemDesign();
}

/**
 * FR-48 (specs/thiet-ke-he-thong): buổi thiết kế hệ thống chỉ là dữ liệu cấu hình: một vị trí, 4 tiêu chí hỏi đáp riêng và
 * hướng dẫn cho người phỏng vấn AI. Không có đề code nên màn chọn buổi không hiện "Vòng code". Chỉ tạo khi chưa có (FR-21).
 */
const SYSTEM_DESIGN_BRIEF = [
  'Đây là buổi thiết kế hệ thống, không có bảng vẽ: ứng viên mô tả bằng lời.',
  'Ở câu chính đầu tiên, đưa một bài thiết kế vừa sức Junior (ví dụ: dịch vụ rút gọn link, hệ thống đặt vé xem phim, '
    + 'bảng tin của mạng xã hội nhỏ). Nói đề trong hai, ba câu và mời ứng viên hỏi lại những gì còn chưa rõ.',
  'Cả buổi xoay quanh đúng bài đó. Mỗi câu chính đi sâu một khía cạnh, lần lượt: làm rõ yêu cầu; ước lượng quy mô '
    + '(số người dùng, số yêu cầu mỗi giây, dung lượng); chọn thành phần và đánh đổi; điểm nghẽn và cách xử lý.',
  'Khi ứng viên nói chung chung, hỏi tiếp bằng con số hoặc tình huống cụ thể. Không đưa lời giải mẫu trong lúc hỏi.',
].join('\n');

async function seedSystemDesign() {
  const track = await prisma.interviewTrack.upsert({
    where: { industry_slug: { industry: 'it', slug: 'thiet-ke-he-thong' } },
    update: {},
    create: {
      industry: 'it',
      slug: 'thiet-ke-he-thong',
      nameVi: 'Thiết kế hệ thống (Backend)',
      nameEn: 'System Design (Backend)',
      levels: ['junior'],
      interviewerBrief: SYSTEM_DESIGN_BRIEF,
    },
  });
  const criteria = [
    { key: 'sd_requirements', nameVi: 'Làm rõ yêu cầu', nameEn: 'Clarifying requirements',
      description: 'Hỏi lại để chốt yêu cầu chức năng và phi chức năng, nói rõ giả định trước khi thiết kế.' },
    { key: 'sd_estimation', nameVi: 'Ước lượng quy mô', nameEn: 'Capacity estimation',
      description: 'Ước lượng số người dùng, số yêu cầu mỗi giây, dung lượng lưu trữ bằng con số hợp lý và dùng chúng để chọn thiết kế.' },
    { key: 'sd_components', nameVi: 'Chọn thành phần và đánh đổi', nameEn: 'Components and trade-offs',
      description: 'Chọn thành phần (API, cơ sở dữ liệu, cache, hàng đợi) phù hợp yêu cầu, nói được vì sao và đánh đổi so với phương án khác.' },
    { key: 'sd_bottlenecks', nameVi: 'Xử lý điểm nghẽn', nameEn: 'Handling bottlenecks',
      description: 'Chỉ ra điểm nghẽn và điểm lỗi đơn lẻ, đề xuất cách mở rộng, nhân bản, chịu lỗi khi tải tăng.' },
  ];
  for (const [i, c] of criteria.entries()) {
    await prisma.rubricCriterion.upsert({
      where: { trackId_key: { trackId: track.id, key: c.key } },
      update: {},
      create: { trackId: track.id, ...c, sortOrder: i, appliesTo: 'VERBAL' },
    });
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
    console.log('Seed xong: 3 vị trí luyện tập, 20 tiêu chí (12 hỏi đáp, 8 vòng code), 12 đề vòng code');
    return;
  }
  await seedDemoAccounts();
  console.log(`Seed xong: 3 vị trí luyện tập, 20 tiêu chí (12 hỏi đáp, 8 vòng code), 12 đề vòng code, 2 tài khoản demo (mật khẩu dev ${DEV_PASSWORD})`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
