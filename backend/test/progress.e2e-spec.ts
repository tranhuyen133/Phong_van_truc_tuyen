import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Cần Postgres đã migrate + seed. Dữ liệu buổi tạo thẳng bằng Prisma để điều khiển ngày giờ.
describe('Tiến bộ (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const password = 'Matkhau@123';
  let backend: { id: string; keys: string[] };
  let frontend: { id: string; keys: string[] };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    const tracks = await prisma.interviewTrack.findMany({
      where: { industry: 'it' },
      // Spec vong-code: tiến bộ chỉ tính buổi hỏi đáp, nên chỉ tiêu chí ALL + VERBAL.
      include: { criteria: { where: { appliesTo: { in: ['ALL', 'VERBAL'] } }, orderBy: { sortOrder: 'asc' } } },
    });
    const pick = (slug: string) => {
      const t = tracks.find((x) => x.slug === slug)!;
      return { id: t.id, keys: t.criteria.map((c) => c.key) };
    };
    backend = pick('backend');
    frontend = pick('frontend');
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'tienbo-e2e-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function newUser(tag: string) {
    const res = await http()
      .post('/auth/register')
      .send({ email: `tienbo-e2e-${tag}-${stamp}@test.vn`, name: `Người ${tag}`, password, ageConfirmed: true })
      .expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { emailVerifiedAt: new Date() } });
    return { token: res.body.accessToken as string, id: res.body.user.id as string };
  }

  /** Tạo một buổi; `scores` theo thứ tự tiêu chí cấu hình. Không có scores → buổi chưa chấm. */
  async function addSession(
    userId: string,
    track: { id: string; keys: string[] },
    startedAt: string,
    scores?: number[],
    status: 'COMPLETED' | 'IN_PROGRESS' | 'ABANDONED' = scores ? 'COMPLETED' : 'IN_PROGRESS',
  ) {
    const start = new Date(startedAt);
    return prisma.practiceSession.create({
      data: {
        userId,
        trackId: track.id,
        level: 'fresher',
        language: 'vi',
        mainQuestionCount: 3,
        status,
        startedAt: start,
        endedAt: status === 'IN_PROGRESS' ? null : new Date(start.getTime() + 20 * 60_000),
        feedback: scores
          ? {
              create: {
                ratings: track.keys.map((k, i) => ({ criterionKey: k, score: scores[i], reason: 'r', evidence: '' })),
                strengths: [`mạnh ${startedAt}`],
                improvements: ['a', 'b', `cải thiện ${startedAt}`],
              },
            }
          : undefined,
      },
    });
  }

  describe('GET /progress', () => {
    it('cần đăng nhập (401); vai trò khác JOB_SEEKER (ADMIN) bị chặn (403)', async () => {
      await http().get('/progress').expect(401);
      // Người dùng ADMIN do test tự tạo (không dựa vào tài khoản seed); guard đọc vai trò từ DB nên token đăng ký vẫn dùng được.
      const admin = await newUser('admin');
      await prisma.user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } });
      await http().get('/progress').set(auth(admin.token)).expect(403);
    });

    it('trackId sai định dạng hoặc không tồn tại: 400; limit ngoài 2–30: 400', async () => {
      const u = await newUser('loi');
      await http().get('/progress?trackId=abc').set(auth(u.token)).expect(400);
      await http().get('/progress?trackId=00000000-0000-4000-8000-000000000000').set(auth(u.token)).expect(400);
      await http().get('/progress?limit=1').set(auth(u.token)).expect(400);
      await http().get('/progress?limit=31').set(auth(u.token)).expect(400);
    });

    it('chưa có buổi đã chấm: 200, track null, points rỗng', async () => {
      const u = await newUser('trong');
      await addSession(u.id, backend, '2026-12-01T03:00:00Z'); // đang diễn ra, không tính
      const res = await http().get('/progress').set(auth(u.token)).expect(200);
      expect(res.body).toMatchObject({ track: null, practicedTracks: [], points: [] });
    });

    it('trả các buổi đã chấm của vị trí, cũ → mới, đủ tiêu chí theo cấu hình; bỏ buổi chưa chấm / bỏ dở', async () => {
      const u = await newUser('day-du');
      await addSession(u.id, backend, '2026-12-01T03:00:00Z', [2, 2, 3, 1]);
      await addSession(u.id, backend, '2026-12-03T03:00:00Z', [3, 2, 3, 2]);
      await addSession(u.id, backend, '2026-12-05T03:00:00Z', undefined, 'ABANDONED');
      await addSession(u.id, backend, '2026-12-06T03:00:00Z');
      await addSession(u.id, backend, '2026-12-07T03:00:00Z', [4, 1, 3, 2]);

      const res = await http().get(`/progress?trackId=${backend.id}`).set(auth(u.token)).expect(200);
      expect(res.body.track).toMatchObject({ id: backend.id, slug: 'backend', nameVi: expect.any(String) });
      expect(res.body.criteria.map((c: { key: string }) => c.key)).toEqual(backend.keys);
      expect(res.body.points).toHaveLength(3);
      expect(res.body.points.map((p: { date: string }) => p.date)).toEqual(['2026-12-01', '2026-12-03', '2026-12-07']);
      expect(res.body.points[2]).toMatchObject({
        sessionId: expect.any(String),
        level: 'fresher',
        averageScore: 2.5,
        durationSec: 1200,
        scores: Object.fromEntries(backend.keys.map((k, i) => [k, [4, 1, 3, 2][i]])),
      });
      expect(res.body.summary).toMatchObject({
        latestAverage: 2.5,
        firstAverage: 2,
        strongest: backend.keys[0],
        latestStrengths: ['mạnh 2026-12-07T03:00:00Z'],
        latestImprovements: ['a', 'b', 'cải thiện 2026-12-07T03:00:00Z'],
      });
      expect(res.body.summary.perCriterion[0]).toEqual({ key: backend.keys[0], latest: 4, change: 2 });
    });

    it('không có trackId: lấy vị trí của buổi chấm gần nhất; practicedTracks liệt kê các vị trí đã chấm', async () => {
      const u = await newUser('hai-vi-tri');
      await addSession(u.id, backend, '2026-12-01T03:00:00Z', [2, 2, 2, 2]);
      await addSession(u.id, frontend, '2026-12-02T03:00:00Z', [3, 3, 3, 3]);
      const res = await http().get('/progress').set(auth(u.token)).expect(200);
      expect(res.body.track.id).toBe(frontend.id);
      expect(res.body.practicedTracks).toEqual(
        expect.arrayContaining([
          { id: backend.id, slug: 'backend', nameVi: expect.any(String), sessions: 1 },
          { id: frontend.id, slug: 'frontend', nameVi: expect.any(String), sessions: 1 },
        ]),
      );
      expect(res.body.practicedTracks).toHaveLength(2);
    });

    it('limit=2 chỉ trả 2 buổi gần nhất; mặc định 8', async () => {
      const u = await newUser('limit');
      for (let d = 1; d <= 10; d++) {
        await addSession(u.id, backend, `2026-11-${String(d).padStart(2, '0')}T03:00:00Z`, [2, 2, 2, 2]);
      }
      const two = await http().get('/progress?limit=2').set(auth(u.token)).expect(200);
      expect(two.body.points.map((p: { date: string }) => p.date)).toEqual(['2026-11-09', '2026-11-10']);
      const def = await http().get('/progress').set(auth(u.token)).expect(200);
      expect(def.body.points).toHaveLength(8);
    });

    it('dữ liệu người A không lộ sang người B; xóa buổi thì biến mất khỏi tiến bộ', async () => {
      const a = await newUser('nguoi-a');
      const b = await newUser('nguoi-b');
      const s = await addSession(a.id, backend, '2026-12-01T03:00:00Z', [3, 3, 3, 3]);
      const resB = await http().get('/progress').set(auth(b.token)).expect(200);
      expect(resB.body.points).toEqual([]);
      const actB = await http().get('/progress/activity').set(auth(b.token)).expect(200);
      expect(actB.body.totalSessions).toBe(0);

      await http().delete(`/practice-sessions/${s.id}`).set(auth(a.token)).expect(204);
      const resA = await http().get('/progress').set(auth(a.token)).expect(200);
      expect(resA.body.points).toEqual([]);
    });
  });

  describe('GET /progress/activity', () => {
    it('cần đăng nhập', () => http().get('/progress/activity').expect(401));

    it('140 ngày theo giờ VN, đếm buổi mọi trạng thái; chuỗi hiện tại tính lùi từ hôm nay/hôm qua', async () => {
      const u = await newUser('lich');
      const now = Date.now();
      const day = 86_400_000;
      // Hôm qua và hôm kia (giờ VN), hôm nay chưa luyện → chuỗi 2.
      const vnNoon = (offsetDays: number) => {
        const vn = new Date(now + 7 * 3_600_000 - offsetDays * day);
        return new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), 12) - 7 * 3_600_000);
      };
      await addSession(u.id, backend, vnNoon(1).toISOString(), [2, 2, 2, 2]);
      await addSession(u.id, backend, vnNoon(1).toISOString());
      await addSession(u.id, backend, vnNoon(2).toISOString(), undefined, 'ABANDONED');
      // 23:30 giờ VN của 5 ngày trước: vẫn tính vào ngày đó.
      const late = new Date(vnNoon(5).getTime() + 11.5 * 3_600_000);
      await addSession(u.id, backend, late.toISOString(), [3, 3, 3, 3]);

      const res = await http().get('/progress/activity').set(auth(u.token)).expect(200);
      expect(res.body.days).toHaveLength(140);
      const byDate = Object.fromEntries(res.body.days.map((d: { date: string; count: number }) => [d.date, d.count]));
      const key = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
      expect(byDate[key(vnNoon(1))]).toBe(2);
      expect(byDate[key(vnNoon(2))]).toBe(1);
      expect(byDate[key(vnNoon(5))]).toBe(1);
      expect(res.body.days.at(-1).date).toBe(key(vnNoon(0)));
      expect(res.body).toMatchObject({ totalSessions: 4, currentStreak: 2, longestStreak: 2 });
    });
  });
});
