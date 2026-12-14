import { PrismaClient, QuestionType, Difficulty, type UserRole } from '@prisma/client';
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

async function seedConfig() {
  // Câu hỏi mẫu không thuộc tổ chức nào (M2); tìm trùng theo tiêu đề.
  const exists = await prisma.question.findFirst({ where: { title: 'Tổng hai số' } });
  if (!exists) {
    await prisma.question.create({
      data: {
        title: 'Tổng hai số',
        bodyMd: 'Đọc hai số nguyên a, b từ một dòng. In ra a + b.',
        type: QuestionType.ALGORITHM,
        difficulty: Difficulty.EASY,
        tags: ['cơ bản'],
        solutionMd: 'Đọc dòng, tách bằng khoảng trắng, cộng lại.',
        templates: {
          create: [
            { language: 'python', starterCode: 'a, b = map(int, input().split())\n# in kết quả\n' },
            { language: 'javascript', starterCode: "const [a, b] = require('fs').readFileSync(0, 'utf8').trim().split(' ').map(Number);\n// in kết quả\n" },
          ],
        },
        testCases: {
          create: [
            { input: '1 2', expectedOutput: '3' },
            { input: '-5 5', expectedOutput: '0' },
            { input: '1000000 2000000', expectedOutput: '3000000', isHidden: true },
          ],
        },
      },
    });
  }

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
        update: { ...c, sortOrder: i },
        create: { trackId: track.id, ...c, sortOrder: i },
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
    console.log('Seed xong: 2 vị trí luyện tập, 8 tiêu chí, 1 câu hỏi mẫu');
    return;
  }
  await seedDemoAccounts();
  console.log(`Seed xong: 2 vị trí luyện tập, 8 tiêu chí, 1 câu hỏi mẫu, 2 tài khoản demo (mật khẩu dev ${DEV_PASSWORD})`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
