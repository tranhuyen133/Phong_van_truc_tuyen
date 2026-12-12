import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Cần Postgres đã migrate + seed (pnpm db:migrate && pnpm db:seed).
describe('Luyện tập (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const password = 'Matkhau@123';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-lt-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  async function newUser(tag: string): Promise<{ token: string; id: string }> {
    const res = await http()
      .post('/auth/register')
      .send({ email: `e2e-lt-${tag}-${stamp}@test.vn`, name: `Người ${tag}`, password })
      .expect(201);
    return { token: res.body.accessToken, id: res.body.user.id };
  }

  describe('GET /tracks', () => {
    it('cần đăng nhập', () => http().get('/tracks').expect(401));

    it('trả vị trí backend và frontend từ seed, mỗi vị trí có cấp độ và tiêu chí', async () => {
      const { token } = await newUser('tracks');
      const res = await http().get('/tracks').set('Authorization', `Bearer ${token}`).expect(200);
      const slugs = res.body.map((t: { slug: string }) => t.slug);
      expect(slugs).toEqual(expect.arrayContaining(['backend', 'frontend']));
      const backend = res.body.find((t: { slug: string }) => t.slug === 'backend');
      expect(backend).toMatchObject({
        id: expect.any(String),
        industry: 'it',
        nameVi: expect.any(String),
        levels: ['intern', 'fresher', 'junior'],
      });
      expect(backend.criteria).toHaveLength(4);
      expect(backend.criteria[0]).toMatchObject({ key: expect.any(String), nameVi: expect.any(String) });
    });
  });

  describe('POST /me/consent', () => {
    it('ghi thời điểm đồng ý xử lý dữ liệu', async () => {
      const { token, id } = await newUser('consent');
      const res = await http().post('/me/consent').set('Authorization', `Bearer ${token}`).expect(200);
      expect(res.body.dataConsentAt).toEqual(expect.any(String));
      const saved = await prisma.user.findUniqueOrThrow({ where: { id } });
      expect(saved.dataConsentAt).toBeInstanceOf(Date);
    });
  });
});
