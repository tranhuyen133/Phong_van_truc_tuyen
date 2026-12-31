import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RetentionModule } from '../src/retention/retention.module.js';
import { RETENTION_ENV } from '../src/retention/retention.scheduler.js';
import { RetentionService } from '../src/retention/retention.service.js';

// Spec don-dep-huong-cu T8 (tiêu chí 25–35): xóa dữ liệu quá hạn trên Postgres thật.
// "Bây giờ" giả ở năm 2001, dữ liệu mẫu ở năm 2000: mốc cắt (cuối năm 2000) không chạm dữ liệu dev hay của file e2e khác.
// Người dùng do test tạo có tiền tố xoahan-e2e-, dọn ở afterAll. Cần Postgres đã migrate + seed (để có vị trí luyện tập).

const NOW = new Date('2001-06-01T00:00:00.000Z');
const NGAY = 24 * 60 * 60 * 1000;
const truoc = (ngay: number) => new Date(NOW.getTime() - ngay * NGAY);
const LINH_GAC = 'linh-gac-noi-dung-xoahan';

describe('Xóa dữ liệu quá hạn (e2e)', () => {
  let prisma: PrismaService;
  let retention: RetentionService;
  let trackId: string;
  const stamp = Date.now();
  const userIds: string[] = [];

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [PrismaModule, RetentionModule] }).compile();
    await mod.init();
    prisma = mod.get(PrismaService);
    retention = mod.get(RetentionService);
    trackId = (await prisma.interviewTrack.findFirstOrThrow({ where: { industry: 'it' } })).id;
  });

  afterAll(async () => {
    await prisma.aiUsage.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'xoahan-e2e-' } } });
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    // Dọn mọi thứ quá hạn còn sót (từ test trước) để số đếm trả về chỉ tính dữ liệu của test hiện tại.
    await retention.purge(NOW);
    vi.restoreAllMocks();
  });

  async function newUser(tag: string) {
    const u = await prisma.user.create({
      data: { email: `xoahan-e2e-${tag}-${stamp}@test.vn`, name: `Xóa hạn ${tag}` },
    });
    userIds.push(u.id);
    return u.id;
  }

  async function newSession(userId: string, startedAt: Date, endedAt: Date | null) {
    const s = await prisma.practiceSession.create({
      data: {
        userId,
        trackId,
        level: 'fresher',
        language: 'vi',
        mainQuestionCount: 3,
        jdText: LINH_GAC,
        status: endedAt ? 'COMPLETED' : 'IN_PROGRESS',
        startedAt,
        endedAt,
      },
    });
    await prisma.practiceTurn.create({
      data: { sessionId: s.id, seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: LINH_GAC },
    });
    return s.id;
  }

  async function newUsage(userId: string, sessionId: string | null, createdAt: Date) {
    const a = await prisma.aiUsage.create({
      data: {
        userId,
        sessionId,
        purpose: 'TURN',
        model: 'gia',
        inputTokens: 1,
        outputTokens: 1,
        costUsdMicros: 1n,
        createdAt,
      },
    });
    return a.id;
  }

  const sessionExists = async (id: string) => (await prisma.practiceSession.count({ where: { id } })) === 1;

  it('25. buổi COMPLETED kết thúc 181 ngày trước bị xóa cùng lượt và nhận xét; ai_usage của buổi còn, session_id null', async () => {
    const u = await newUser('t25');
    const s = await newSession(u, truoc(182), truoc(181));
    await prisma.practiceFeedback.create({
      data: { sessionId: s, ratings: {}, strengths: [LINH_GAC], improvements: [] },
    });
    const a1 = await newUsage(u, s, truoc(181));
    const a2 = await newUsage(u, s, truoc(181));

    const r = await retention.purge(NOW);

    expect(r.sessions).toBe(1);
    expect(await sessionExists(s)).toBe(false);
    expect(await prisma.practiceTurn.count({ where: { sessionId: s } })).toBe(0);
    expect(await prisma.practiceFeedback.count({ where: { sessionId: s } })).toBe(0);
    const usage = await prisma.aiUsage.findMany({ where: { id: { in: [a1, a2] } } });
    expect(usage).toHaveLength(2);
    expect(usage.every((x) => x.sessionId === null)).toBe(true);
  });

  it('26–28. mốc 180 ngày: 179 ngày còn; IN_PROGRESS theo started_at (181 xóa, 179 còn); ưu tiên ended_at', async () => {
    const u = await newUser('t26');
    const con179 = await newSession(u, truoc(180), truoc(179));
    const dangDo181 = await newSession(u, truoc(181), null);
    const dangDo179 = await newSession(u, truoc(179), null);
    const batDauCuKetThucMoi = await newSession(u, truoc(200), truoc(10));

    const r = await retention.purge(NOW);

    expect(r.sessions).toBe(1);
    expect(await sessionExists(con179)).toBe(true);
    expect(await sessionExists(dangDo181)).toBe(false);
    expect(await sessionExists(dangDo179)).toBe(true);
    expect(await sessionExists(batDauCuKetThucMoi)).toBe(true);
  });

  it('29. ai_usage 366 ngày bị xóa, 364 ngày còn', async () => {
    const u = await newUser('t29');
    const cu = await newUsage(u, null, truoc(366));
    const moi = await newUsage(u, null, truoc(364));

    const r = await retention.purge(NOW);

    expect(r.aiUsage).toBe(1);
    expect(await prisma.aiUsage.count({ where: { id: cu } })).toBe(0);
    expect(await prisma.aiUsage.count({ where: { id: moi } })).toBe(1);
  });

  it('30. practice_daily_usage cũ hơn 180 ngày (ngày VN) bị xóa; đúng mốc và hôm nay còn', async () => {
    const u = await newUser('t30');
    // vnDay(NOW) = 2001-06-01; mốc = 2000-12-03 (180 ngày trước).
    const ngay = (d: string) => new Date(`${d}T00:00:00.000Z`);
    await prisma.practiceDailyUsage.createMany({
      data: [
        { userId: u, day: ngay('2000-12-02'), count: 1 },
        { userId: u, day: ngay('2000-12-03'), count: 1 },
        { userId: u, day: ngay('2001-06-01'), count: 1 },
      ],
    });

    const r = await retention.purge(NOW);

    expect(r.dailyUsage).toBe(1);
    const con = await prisma.practiceDailyUsage.findMany({ where: { userId: u }, orderBy: { day: 'asc' } });
    expect(con.map((x) => x.day.toISOString().slice(0, 10))).toEqual(['2000-12-03', '2001-06-01']);
  });

  it('31. email_tokens hết hạn 2 ngày trước bị xóa; token chưa hết hạn còn', async () => {
    const u = await newUser('t31');
    const tok = (hash: string, expiresAt: Date) =>
      prisma.emailToken.create({ data: { userId: u, purpose: 'VERIFY_EMAIL', tokenHash: hash, expiresAt } });
    const cu = await tok(`xoahan-${stamp}-cu`.padEnd(64, '0').slice(0, 64), truoc(2));
    const moi = await tok(`xoahan-${stamp}-moi`.padEnd(64, '0').slice(0, 64), new Date(NOW.getTime() + NGAY));

    const r = await retention.purge(NOW);

    expect(r.emailTokens).toBe(1);
    expect(await prisma.emailToken.count({ where: { id: cu.id } })).toBe(0);
    expect(await prisma.emailToken.count({ where: { id: moi.id } })).toBe(1);
  });

  it('32. dữ liệu người dùng khác và dữ liệu mới hơn mốc không đổi', async () => {
    const u = await newUser('t32');
    const khac = await newUser('t32-khac');
    await newSession(u, truoc(300), truoc(300));
    const moiCuaKhac = await newSession(khac, truoc(5), truoc(5));
    const moiCuaU = await newSession(u, truoc(1), null);
    const dem = () =>
      Promise.all([
        prisma.practiceSession.count({ where: { userId: khac } }),
        prisma.practiceTurn.count({ where: { session: { userId: khac } } }),
        // Chỉ đếm ai_usage của hai người dùng test: file e2e khác chạy song song cũng ghi bảng này.
        prisma.aiUsage.count({ where: { userId: { in: [u, khac] } } }),
      ]);
    await newUsage(khac, moiCuaKhac, truoc(5));
    const truocKhi = await dem();

    await retention.purge(NOW);

    expect(await dem()).toEqual(truocKhi);
    expect(await sessionExists(moiCuaKhac)).toBe(true);
    expect(await sessionExists(moiCuaU)).toBe(true);
  });

  it('33. 5 buổi quá hạn, batch = 2 → sessions 5, xóa buổi trong 3 lô', async () => {
    const u = await newUser('t33');
    for (let i = 0; i < 5; i++) await newSession(u, truoc(200 + i), truoc(199 + i));
    const spy = vi.spyOn(prisma.practiceSession, 'deleteMany');

    const r = await retention.purge(NOW, 2);

    expect(r.sessions).toBe(5);
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it('34. chạy lần hai trả 0; hai lần chạy đồng thời không lỗi, tổng buổi xóa bằng số buổi quá hạn', async () => {
    const u = await newUser('t34');
    for (let i = 0; i < 6; i++) await newSession(u, truoc(250 + i), truoc(249 + i));
    await newUsage(u, null, truoc(400));

    const [a, b] = await Promise.all([retention.purge(NOW, 2), retention.purge(NOW, 2)]);
    expect(a.sessions + b.sessions).toBe(6);
    expect(a.aiUsage + b.aiUsage).toBe(1);

    expect(await retention.purge(NOW)).toEqual({
      sessions: 0,
      aiUsage: 0,
      dailyUsage: 0,
      emailTokens: 0,
      resumes: 0,
      notifications: 0,
      auditLogs: 0,
      candidates: 0,
    });
  });

  it('FR-40: resume_ai_daily_usage cũ hơn 180 ngày (ngày VN) bị xóa, cộng vào số hạn mức ngày', async () => {
    const u = await newUser('cvai');
    const ngay = (d: string) => new Date(`${d}T00:00:00.000Z`);
    await prisma.resumeAiDailyUsage.createMany({
      data: [
        { userId: u, day: ngay('2000-12-02'), count: 2 },
        { userId: u, day: ngay('2000-12-03'), count: 1 },
      ],
    });

    const r = await retention.purge(NOW);

    expect(r.dailyUsage).toBe(1);
    const con = await prisma.resumeAiDailyUsage.findMany({ where: { userId: u } });
    expect(con.map((x) => x.day.toISOString().slice(0, 10))).toEqual(['2000-12-03']);
  });

  it('FR-38: CV không sửa quá 180 ngày bị xóa, CV mới giữ lại', async () => {
    const u = await newUser('cv');
    const empty = { summary: '', experience: [], projects: [], skills: [], education: [] };
    const old = await prisma.resume.create({ data: { userId: u, title: 'cũ', text: 'x', extracted: empty } });
    const fresh = await prisma.resume.create({ data: { userId: u, title: 'mới', text: 'x', extracted: empty } });
    // updated_at do Prisma tự đặt; lùi bằng SQL để giả CV cũ.
    await prisma.$executeRaw`UPDATE resumes SET updated_at = ${truoc(181)} WHERE id = ${old.id}::uuid`;

    const r = await retention.purge(NOW);

    expect(r.resumes).toBe(1);
    expect(await prisma.resume.findUnique({ where: { id: old.id } })).toBeNull();
    expect(await prisma.resume.findUnique({ where: { id: fresh.id } })).not.toBeNull();
  });

  it('cv-day-du: JD không sửa quá 180 ngày bị xóa; giữ JD mới và JD đang gắn với CV còn hạn', async () => {
    const u = await newUser('jd');
    const empty = { summary: '', experience: [], projects: [], skills: [], education: [] };
    const make = (title: string) => prisma.savedJob.create({ data: { userId: u, title, jdText: 'x' } });
    const [cu, dangGan, cuCuaCvCu, moi] = [await make('cũ'), await make('đang gắn'), await make('gắn CV hết hạn'), await make('mới')];
    await prisma.resume.create({ data: { userId: u, title: 'CV mới', text: 'x', extracted: empty, savedJobId: dangGan.id } });
    const cvCu = await prisma.resume.create({ data: { userId: u, title: 'CV cũ', text: 'x', extracted: empty, savedJobId: cuCuaCvCu.id } });
    await prisma.$executeRaw`UPDATE resumes SET updated_at = ${truoc(181)} WHERE id = ${cvCu.id}::uuid`;
    await prisma.$executeRaw`UPDATE saved_jobs SET updated_at = ${truoc(181)}
      WHERE id IN (${cu.id}::uuid, ${dangGan.id}::uuid, ${cuCuaCvCu.id}::uuid)`;

    const r = await retention.purge(NOW);

    expect(r.resumes).toBe(3); // 1 CV + 2 JD
    const left = await prisma.savedJob.findMany({ where: { userId: u }, select: { id: true } });
    expect(left.map((j) => j.id).sort()).toEqual([dangGan.id, moi.id].sort());
  });

  it('FR-46: nhật ký quản trị quá 365 ngày bị xóa, dòng mới giữ lại', async () => {
    const u = await newUser('nk');
    const old = await prisma.adminAuditLog.create({
      data: { actorId: u, action: 'PRO_GRANT', targetType: 'USER', targetId: u, createdAt: truoc(366) },
    });
    const fresh = await prisma.adminAuditLog.create({
      data: { actorId: u, action: 'PRO_GRANT', targetType: 'USER', targetId: u, createdAt: truoc(364) },
    });

    const r = await retention.purge(NOW);

    expect(r.auditLogs).toBe(1);
    expect(await prisma.adminAuditLog.findUnique({ where: { id: old.id } })).toBeNull();
    expect(await prisma.adminAuditLog.findUnique({ where: { id: fresh.id } })).not.toBeNull();
    // Nhật ký không có khóa ngoại tới đối tượng: dọn dòng còn lại ở đây.
    await prisma.adminAuditLog.delete({ where: { id: fresh.id } });
  });

  it('FR-43: thông báo quá 90 ngày bị xóa, thông báo mới giữ lại', async () => {
    const u = await newUser('tb');
    const old = await prisma.notification.create({ data: { userId: u, type: 'PRO_EXPIRED', targetId: 'cu', createdAt: truoc(91) } });
    const fresh = await prisma.notification.create({ data: { userId: u, type: 'PRO_EXPIRING', targetId: 'moi', createdAt: truoc(89) } });

    const r = await retention.purge(NOW);

    expect(r.notifications).toBe(1);
    expect(await prisma.notification.findUnique({ where: { id: old.id } })).toBeNull();
    expect(await prisma.notification.findUnique({ where: { id: fresh.id } })).not.toBeNull();
  });

  it('39. NODE_ENV=development: dựng module rồi close() không để lại timer nào, không chạy purge', async () => {
    // Timer đã unref() không hiện trong process.getActiveResourcesInfo(), nên theo dõi setTimeout/clearTimeout:
    // mọi timer bộ hẹn giờ tạo lúc init (lần sau khởi động 60 giây + lần 03:00) phải bị hủy khi close().
    const mod = await Test.createTestingModule({ imports: [PrismaModule, RetentionModule] })
      .overrideProvider(RETENTION_ENV)
      .useValue({ NODE_ENV: 'development' })
      .compile();
    const app = mod.createNestApplication();
    const spy = vi.spyOn(app.get(RetentionService), 'purge');
    const tao: unknown[] = [];
    const setGoc = globalThis.setTimeout;
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) => {
      const h = setGoc(fn, ms);
      if ((ms ?? 0) >= 60_000) tao.push(h);
      return h;
    }) as typeof setTimeout);
    const huy = vi.spyOn(globalThis, 'clearTimeout');
    await app.init();
    expect(tao).toHaveLength(2);
    await app.close();
    for (const h of tao) expect(huy).toHaveBeenCalledWith(h);
    expect(spy).not.toHaveBeenCalled();
  });

  it('35. mỗi lần chạy đúng một dòng log "Xóa dữ liệu quá hạn:" có số đếm, không có email, id hay nội dung', async () => {
    const u = await newUser('t35');
    const s = await newSession(u, truoc(190), truoc(190));
    const logs: string[] = [];
    vi.spyOn(Logger.prototype, 'log').mockImplementation((m: unknown) => {
      logs.push(String(m));
    });

    await retention.purge(NOW);

    const dong = logs.filter((l) => l.startsWith('Xóa dữ liệu quá hạn:'));
    expect(dong).toHaveLength(1);
    expect(dong[0]).toMatch(/^Xóa dữ liệu quá hạn: 1 buổi, 0 dòng ai_usage, 0 hạn mức ngày, 0 token email, 0 CV, 0 thông báo, 0 dòng nhật ký quản trị, 0 ứng viên \(\d+ ms\)$/);
    const tatCa = logs.join('\n');
    for (const bimat of [LINH_GAC, u, s, 'xoahan-e2e-', '@test.vn']) expect(tatCa).not.toContain(bimat);
  });
});
