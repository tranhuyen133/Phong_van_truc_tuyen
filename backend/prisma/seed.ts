import { PrismaClient, OrgRole, QuestionType, Difficulty } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await argon2.hash('Matkhau@123');

  let org = await prisma.organization.findFirst({ where: { name: 'Công ty Demo' } });
  if (!org) org = await prisma.organization.create({ data: { name: 'Công ty Demo' } });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@demo.vn' },
    update: {},
    create: { email: 'admin@demo.vn', name: 'Quản trị Demo', passwordHash },
  });
  const interviewer = await prisma.user.upsert({
    where: { email: 'pv@demo.vn' },
    update: {},
    create: { email: 'pv@demo.vn', name: 'Phỏng vấn viên Demo', passwordHash },
  });
  await prisma.user.upsert({
    where: { email: 'timviec@demo.vn' },
    update: {},
    create: { email: 'timviec@demo.vn', name: 'Người tìm việc Demo', passwordHash },
  });

  for (const [user, role] of [[admin, OrgRole.ADMIN], [interviewer, OrgRole.INTERVIEWER]] as const) {
    await prisma.membership.upsert({
      where: { userId_orgId: { userId: user.id, orgId: org.id } },
      update: { role },
      create: { userId: user.id, orgId: org.id, role },
    });
  }

  const exists = await prisma.question.findFirst({ where: { orgId: org.id, title: 'Tổng hai số' } });
  if (!exists) {
    await prisma.question.create({
      data: {
        orgId: org.id,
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

  console.log('Seed xong: 1 tổ chức, 3 tài khoản (mật khẩu Matkhau@123), 1 câu hỏi');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
