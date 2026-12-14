import { PrismaClient, OrgRole, QuestionType, Difficulty } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await argon2.hash('Matkhau@123');

  let org = await prisma.organization.findFirst({ where: { name: 'Công ty Demo' } });
  if (!org) org = await prisma.organization.create({ data: { name: 'Công ty Demo' } });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@demo.vn' },
    // DB mới (CI, máy mới): M1 không có membership để chép, nên seed tự đặt vai trò ở cả hai nhánh. Không đặt lại mật khẩu.
    update: { role: 'ADMIN' },
    create: { email: 'admin@demo.vn', name: 'Quản trị Demo', role: 'ADMIN', passwordHash, emailVerifiedAt: new Date(), ageConfirmedAt: new Date() },
  });
  const interviewer = await prisma.user.upsert({
    where: { email: 'pv@demo.vn' },
    update: {},
    create: { email: 'pv@demo.vn', name: 'Phỏng vấn viên Demo', passwordHash, emailVerifiedAt: new Date(), ageConfirmedAt: new Date() },
  });
  await prisma.user.upsert({
    where: { email: 'timviec@demo.vn' },
    update: {},
    create: { email: 'timviec@demo.vn', name: 'Người tìm việc Demo', passwordHash, emailVerifiedAt: new Date(), ageConfirmedAt: new Date() },
  });

  for (const [user, role] of [[admin, OrgRole.ADMIN], [interviewer, OrgRole.INTERVIEWER]] as const) {
    await prisma.membership.upsert({
      where: { userId_orgId: { userId: user.id, orgId: org.id } },
      update: { role },
      create: { userId: user.id, orgId: org.id, role },
    });
  }

  // Câu hỏi mẫu không còn thuộc tổ chức (M2); tìm trùng theo tiêu đề.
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

  console.log('Seed xong: 1 tổ chức, 3 tài khoản (mật khẩu Matkhau@123), 1 câu hỏi, 2 vị trí luyện tập');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
