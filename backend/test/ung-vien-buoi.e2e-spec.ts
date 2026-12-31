import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { hashToken } from '../src/auth/email-token.service.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { InterviewReminderService } from '../src/interviews/interview-reminder.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RetentionService } from '../src/retention/retention.service.js';

/** specs/khong-gian-phong-van-vien, giai đoạn 2: ứng viên, buổi, lời mời. Hộp thư giả, không gửi email thật. */
interface U {
  id: string;
  email: string;
  name: string;
  token: string;
}
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('Ứng viên và buổi phỏng vấn (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  const stamp = Date.now();
  // Mã ngẫu nhiên, không phải giờ: file e2e khác nạp cùng mili giây sẽ dọn nhầm dữ liệu có cùng con số.
  const prefix = `uvb-e2e-${randomUUID().slice(0, 8)}`;
  const mails: MailMessage[] = [];
  let mailFails = false;
  let host: U;
  let ha: U;
  let vy: U;
  let seeker: U;
  let admin: U;
  let templateId: string;
  let questionIds: string[];
  /** Mỗi test một ngày riêng để không trùng lịch của nhau. */
  let dayNo = 1;
  const nextStart = () => new Date(Math.ceil(stamp / HOUR) * HOUR + dayNo++ * DAY);

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({
        send: async (m: MailMessage) => {
          if (mailFails) throw new Error('SMTP hỏng');
          mails.push(m);
        },
      })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);
    host = await mkUser('chutri', 'INTERVIEWER');
    ha = await mkUser('ha', 'INTERVIEWER');
    vy = await mkUser('vy', 'INTERVIEWER');
    seeker = await mkUser('timviec', 'JOB_SEEKER');
    admin = await mkUser('quantri', 'ADMIN');
    templateId = (
      await prisma.scorecardTemplate.create({
        data: {
          name: `Mẫu ${prefix}`.slice(0, 80),
          criteria: { create: [{ position: 0, name: 'Giải quyết vấn đề', required: true, level1: 'a', level2: 'b', level3: 'c', level4: 'd' }] },
        },
      })
    ).id;
    questionIds = [];
    for (const n of [1, 2]) {
      const q = await prisma.question.create({ data: { title: `Đề ${n} ${prefix}`, bodyMd: 'x', type: 'ALGORITHM', difficulty: 'EASY', tags: ['SQL'], active: false } });
      questionIds.push(q.id);
    }
  });

  beforeEach(() => {
    mails.length = 0;
    mailFails = false;
  });

  afterAll(async () => {
    await prisma.candidate.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.question.deleteMany({ where: { id: { in: questionIds } } });
    await prisma.scorecardTemplate.deleteMany({ where: { id: templateId } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await app.close();
  });

  async function mkUser(tag: string, role: 'ADMIN' | 'JOB_SEEKER' | 'INTERVIEWER'): Promise<U> {
    const email = `${prefix}-${tag}@test.vn`;
    const name = `Tên ${tag}`;
    const u = await prisma.user.create({ data: { email, name, passwordHash: 'x', role, emailVerifiedAt: new Date() } });
    return { id: u.id, email, name, token: await jwt.signAsync({ sub: u.id, email }) };
  }
  const http = () => request(app.getHttpServer());
  const auth = (u: U) => ({ Authorization: `Bearer ${u.token}` });
  const mail = (tag: string) => `${prefix}-uv-${tag}@test.vn`;
  const body = (tag: string, over: Record<string, unknown> = {}) => ({
    title: 'Phỏng vấn Backend',
    position: 'Backend Developer',
    startsAt: nextStart().toISOString(),
    durationMin: 60,
    meetingUrl: 'https://meet.vd.vn/abc',
    scorecardTemplateId: templateId,
    candidate: { name: 'Nguyễn Lan', email: mail(tag) },
    interviewerIds: [],
    observerIds: [],
    questionIds: [],
    ...over,
  });
  const post = (b: object, u = host) => http().post('/interviewer/interviews').set(auth(u)).send(b);
  const tokenIn = (m: MailMessage) => /\/loi-moi\/([\w-]+)/.exec(m.text)![1];
  async function created(tag: string, over: Record<string, unknown> = {}): Promise<{ id: string; token: string }> {
    const r = await post(body(tag, over));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    return { id: r.body.id as string, token: tokenIn(mails.at(-1)!) };
  }
  const detail = async (id: string, u = host) => (await http().get(`/interviewer/interviews/${id}`).set(auth(u)).expect(200)).body;

  it('chỉ phỏng vấn viên: người tìm việc và quản trị → 403, chưa đăng nhập → 401', async () => {
    const id = '00000000-0000-4000-8000-00000000abcd';
    for (const path of ['candidates', 'interviews', `interviews/${id}`, 'colleagues', 'scorecard-templates']) {
      await http().get(`/interviewer/${path}`).set(auth(seeker)).expect(403);
      await http().get(`/interviewer/${path}`).set(auth(admin)).expect(403);
      await http().get(`/interviewer/${path}`).expect(401);
    }
    await post(body('x'), seeker).expect(403);
    await http().delete(`/interviewer/candidates/${id}`).set(auth(seeker)).expect(403);
  });

  it('đồng nghiệp: chỉ id và tên của phỏng vấn viên khác; mẫu scorecard: tên và số tiêu chí', async () => {
    const list = (await http().get('/interviewer/colleagues').set(auth(host)).expect(200)).body as { id: string; name: string }[];
    expect(list).toContainEqual({ id: ha.id, name: ha.name });
    const ids = list.map((c) => c.id);
    expect(ids).not.toContain(host.id);
    expect(ids).not.toContain(seeker.id);
    expect(ids).not.toContain(admin.id);
    const templates = (await http().get('/interviewer/scorecard-templates').set(auth(host)).expect(200)).body as { id: string }[];
    expect(templates.find((t) => t.id === templateId)).toEqual({ id: templateId, name: expect.any(String), isDefault: false, criteriaCount: 1 });
  });

  describe('ứng viên', () => {
    const add = (b: object) => http().post('/interviewer/candidates').set(auth(host)).send(b);
    const list = async (q: string) => (await http().get(`/interviewer/candidates?${q}`).set(auth(host)).expect(200)).body;

    it('thêm, tìm không dấu và theo email, sửa, trùng email → 409', async () => {
      const r = await add({ name: ' Đỗ  Thùy Ánh ', email: mail('ANH').toUpperCase(), position: 'Backend', yearsExperience: 4, skills: ['Go', 'PostgreSQL'], note: 'giới thiệu' }).expect(201);
      expect(r.body).toMatchObject({ name: 'Đỗ Thùy Ánh', email: mail('anh'), yearsExperience: 4, skills: ['Go', 'PostgreSQL'], interviewCount: 0, lastInterview: null });
      const ids = async (q: string) => ((await list(`q=${encodeURIComponent(q)}`)).items as { id: string }[]).map((c) => c.id);
      expect(await ids('do thuy anh')).toContain(r.body.id);
      expect(await ids(mail('anh'))).toEqual([r.body.id]);
      await add({ name: 'Khác', email: mail('anh'), position: 'x' }).expect(409);
      const p = await http().patch(`/interviewer/candidates/${r.body.id}`).set(auth(ha)).send({ name: 'Lê Bình', note: '' }).expect(200);
      expect(p.body).toMatchObject({ name: 'Lê Bình', note: null, position: 'Backend' });
      expect(await ids('le binh')).toContain(r.body.id);
    });

    it.each([[{ name: '' }], [{ email: 'sai' }], [{ position: '' }], [{ yearsExperience: -1 }], [{ skills: Array.from({ length: 21 }, (_, i) => `k${i}`) }], [{ la: 1 }]])('dữ liệu sai %j → 400', async (over) => {
      await add({ name: 'A', email: mail('sai'), position: 'x', ...over }).expect(400);
    });

    it('phân trang 20 dòng, lọc vị trí, lọc ngày theo giờ Việt Nam', async () => {
      const position = `Vị trí ${prefix}`;
      await prisma.candidate.createMany({
        data: Array.from({ length: 21 }, (_, i) => ({ name: `P${i}`, email: mail(`trang${i}`), position, searchText: `p${i}` })),
      });
      const p1 = await list(`position=${encodeURIComponent(position)}`);
      expect(p1.total).toBe(21);
      expect(p1.items).toHaveLength(20);
      expect(p1.positions).toContain(position);
      expect((await list(`position=${encodeURIComponent(position)}&page=2`)).items).toHaveLength(1);

      // 23:30 ngày 10 và 00:30 ngày 11 giờ Việt Nam (năm 2031 để không đụng dữ liệu khác).
      const at = async (tag: string, startsAt: string) => {
        const c = await prisma.candidate.findUniqueOrThrow({ where: { email: mail(tag) } });
        await prisma.interview.create({ data: { candidateId: c.id, title: 't', position, startsAt: new Date(startsAt), durationMin: 30, meetingUrl: 'https://a.vn', scorecardName: 'm', criteria: [] } });
        return c.id;
      };
      const dem = await at('trang0', '2031-03-10T16:30:00.000Z');
      const sang = await at('trang1', '2031-03-10T17:30:00.000Z');
      const on = async (d: string) => ((await list(`from=${d}&to=${d}`)).items as { id: string }[]).map((c) => c.id);
      expect(await on('2031-03-10')).toEqual([dem]);
      expect(await on('2031-03-11')).toEqual([sang]);
      await http().get('/interviewer/candidates?from=2031-03-11&to=2031-03-10').set(auth(host)).expect(400);
      await http().get('/interviewer/candidates?page=0').set(auth(host)).expect(400);
    });

    it('xóa ứng viên là xóa hẳn buổi, người tham gia, đề, lời mời; link mời hết dùng', async () => {
      const { id, token } = await created('xoa', { interviewerIds: [ha.id], questionIds });
      const { candidateId } = await prisma.interview.findUniqueOrThrow({ where: { id } });
      await http().delete(`/interviewer/candidates/${candidateId}`).set(auth(host)).expect(204);
      expect(await prisma.interview.count({ where: { id } })).toBe(0);
      expect(await prisma.interviewParticipant.count({ where: { interviewId: id } })).toBe(0);
      expect(await prisma.interviewQuestion.count({ where: { interviewId: id } })).toBe(0);
      expect(await prisma.interviewInvite.count({ where: { interviewId: id } })).toBe(0);
      await http().get(`/invites/${token}`).expect(404);
      await http().delete(`/interviewer/candidates/${candidateId}`).set(auth(host)).expect(404);
    });
  });

  describe('tạo buổi', () => {
    it('lưu đủ, người tạo là chủ trì, chép bộ tiêu chí, đúng thứ tự đề; gửi một email kèm .ics', async () => {
      const b = body('du', { interviewerIds: [ha.id], observerIds: [vy.id], questionIds: [questionIds[1], questionIds[0]], note: 'nội bộ' });
      const r = await post(b).expect(201);
      expect(r.body).toEqual({ id: expect.any(String), emailSent: true });
      const d = await detail(r.body.id, vy);
      expect(d).toMatchObject({
        title: 'Phỏng vấn Backend',
        startsAt: b.startsAt,
        durationMin: 60,
        status: 'SCHEDULED',
        note: 'nội bộ',
        candidate: { name: 'Nguyễn Lan', email: mail('du'), position: 'Backend Developer' },
        invite: { state: 'PENDING', respondedAt: null, sentAt: expect.any(String) },
        criteria: [{ name: 'Giải quyết vấn đề', required: true, levels: ['a', 'b', 'c', 'd'] }],
        others: [],
      });
      expect(d.participants).toEqual([
        { id: host.id, name: host.name, role: 'HOST' },
        { id: ha.id, name: ha.name, role: 'INTERVIEWER' },
        { id: vy.id, name: vy.name, role: 'OBSERVER' },
      ]);
      expect(d.questions.map((q: { id: string }) => q.id)).toEqual([questionIds[1], questionIds[0]]);
      expect(mails).toHaveLength(1);
      expect(mails[0]).toMatchObject({ to: mail('du'), replyTo: host.email });
      const ics = mails[0].attachments![0].content;
      expect(ics).toContain(`UID:${r.body.id}@phong-van`);
      expect(ics).toContain(`DTSTART:${b.startsAt.slice(0, 19).replace(/[-:]/g, '')}Z`);
      expect(JSON.stringify(mails[0])).not.toContain('nội bộ');
      expect((await prisma.interviewInvite.findUniqueOrThrow({ where: { interviewId: r.body.id } })).tokenHash).toBe(hashToken(tokenIn(mails[0])));
    });

    it('sửa mẫu scorecard sau đó không đổi buổi đã tạo', async () => {
      const { id } = await created('chep');
      await prisma.scorecardCriterion.updateMany({ where: { templateId }, data: { name: 'Tên mới' } });
      expect((await detail(id)).criteria[0].name).toBe('Giải quyết vấn đề');
      await prisma.scorecardCriterion.updateMany({ where: { templateId }, data: { name: 'Giải quyết vấn đề' } });
    });

    it('ứng viên đã có thì dùng hồ sơ cũ, không ghi đè tên; trang chi tiết thấy buổi khác của họ', async () => {
      const a = await created('cu');
      const b = await created('cu', { candidate: { name: 'Tên khác', email: mail('cu').toUpperCase() } });
      const d = await detail(b.id);
      expect(d.candidate.name).toBe('Nguyễn Lan');
      expect(d.others.map((o: { id: string }) => o.id)).toEqual([a.id]);
      const row = (await http().get(`/interviewer/candidates?q=${mail('cu')}`).set(auth(host)).expect(200)).body.items[0];
      expect(row).toMatchObject({ interviewCount: 2, lastInterview: { id: b.id } });
    });

    it('trùng lịch → 409 nêu tên người; chạm mép thì được; quan sát viên trùng thì được', async () => {
      const startsAt = nextStart();
      await created('t1', { startsAt: startsAt.toISOString(), interviewerIds: [ha.id], observerIds: [vy.id] });
      const at = (min: number, over: object = {}) => ({ startsAt: new Date(startsAt.getTime() + min * 60_000).toISOString(), ...over });
      const busy = await post(body('t2', at(30, { interviewerIds: [ha.id] })), vy).expect(409);
      expect(busy.body).toMatchObject({ code: 'SCHEDULE_CONFLICT', message: `Giờ này bị trùng lịch của ${ha.name}.` });
      await post(body('t2', at(-30))).expect(409);
      expect(await prisma.candidate.count({ where: { email: mail('t2') } })).toBe(0);
      expect(mails).toHaveLength(1);
      await post(body('t3', at(30)), vy).expect(201);
      await post(body('t4', at(60))).expect(201);
      await post(body('t5', at(-60))).expect(201);
    });

    it('hai yêu cầu cùng lúc cùng giờ: đúng một cái được', async () => {
      const startsAt = nextStart().toISOString();
      const rs = await Promise.all([post(body('s1', { startsAt })), post(body('s2', { startsAt, interviewerIds: [host.id] }), ha)]);
      expect(rs.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409]);
    });

    it('dữ liệu sai → 400', async () => {
      const cases: Record<string, unknown>[] = [
        { startsAt: new Date(Date.now() - HOUR).toISOString() },
        { startsAt: new Date(Date.now() + 400 * DAY).toISOString() },
        { startsAt: '2027-01-01T10:00' },
        { durationMin: 50 },
        { meetingUrl: 'http://meet.vd.vn/a' },
        { meetingUrl: 'javascript:alert(1)' },
        { title: '' },
        { candidate: { name: 'A', email: 'sai' } },
        { candidate: undefined },
        { interviewerIds: [host.id] },
        { interviewerIds: [ha.id], observerIds: [ha.id] },
        { interviewerIds: [seeker.id] },
        { questionIds: [questionIds[0], questionIds[0]] },
        { questionIds: ['00000000-0000-4000-8000-00000000abcd'] },
        { scorecardTemplateId: '00000000-0000-4000-8000-00000000abcd' },
      ];
      for (const over of cases) {
        const r = await post(body('sai', over));
        expect(r.status, JSON.stringify(over)).toBe(400);
      }
      expect(mails).toHaveLength(0);
    });

    it('quá 6 người hoặc quá 10 đề → 400', async () => {
      const ids = (n: number) => Array.from({ length: n }, (_, i) => `00000000-0000-4000-8000-0000000000${10 + i}`);
      expect((await post(body('q', { interviewerIds: ids(3), observerIds: ids(6).slice(3) })).expect(400)).body.message).toContain('6 người');
      await post(body('q', { questionIds: ids(11) })).expect(400);
    });

    it('gửi email lỗi: buổi vẫn được tạo, gửi lại được; link cũ hết dùng, câu trả lời giữ nguyên', async () => {
      mailFails = true;
      const r = await post(body('loi')).expect(201);
      expect(r.body.emailSent).toBe(false);
      expect((await detail(r.body.id)).invite.sentAt).toBeNull();
      mailFails = false;
      const resend = () => http().post(`/interviewer/interviews/${r.body.id}/resend-invite`).set(auth(ha));
      expect((await resend().expect(200)).body).toEqual({ emailSent: true });
      const first = tokenIn(mails[0]);
      await http().post(`/invites/${first}/respond`).send({ answer: 'ACCEPTED' }).expect(200);
      await resend().expect(200);
      expect(mails[1].replyTo).toBe(host.email);
      await http().get(`/invites/${first}`).expect(404);
      expect((await http().get(`/invites/${tokenIn(mails[1])}`).expect(200)).body.state).toBe('ACCEPTED');
      await prisma.interview.update({ where: { id: r.body.id }, data: { startsAt: new Date(Date.now() - 2 * HOUR) } });
      await resend().expect(409);
    });

    it('quá 30 email mời một giờ → 429 và không tạo buổi', async () => {
      const u = await mkUser('nhieu', 'INTERVIEWER');
      const { id } = (await post(body('han'), u).expect(201)).body as { id: string };
      for (let i = 0; i < 29; i++) await http().post(`/interviewer/interviews/${id}/resend-invite`).set(auth(u)).expect(200);
      await post(body('han2'), u).expect(429);
      expect(await prisma.candidate.count({ where: { email: mail('han2') } })).toBe(0);
    });

    it('không có buổi → 404; trạng thái tính theo giờ', async () => {
      await http().get('/interviewer/interviews/00000000-0000-4000-8000-00000000abcd').set(auth(host)).expect(404);
      const { id } = await created('gio');
      const move = (ms: number) => prisma.interview.update({ where: { id }, data: { startsAt: new Date(Date.now() + ms) } });
      await move(-10 * 60_000);
      expect((await detail(id)).status).toBe('ONGOING');
      await move(-61 * 60_000);
      expect((await detail(id)).status).toBe('ENDED');
    });

    it('danh sách buổi theo khoảng: tối đa 31 ngày, lọc theo người', async () => {
      const startsAt = nextStart();
      const { id } = await created('ds', { startsAt: startsAt.toISOString(), interviewerIds: [ha.id], questionIds });
      const day = new Date(startsAt.getTime() + 7 * HOUR).toISOString().slice(0, 10);
      const get = (q: string) => http().get(`/interviewer/interviews?${q}`).set(auth(vy));
      const r = await get(`from=${day}&to=${day}&userId=${ha.id}`).expect(200);
      expect(r.body).toEqual([
        expect.objectContaining({ id, candidateName: 'Nguyễn Lan', meetingUrl: 'https://meet.vd.vn/abc', questionCount: 2, status: 'SCHEDULED', inviteState: 'PENDING', participants: expect.arrayContaining([{ id: ha.id, name: ha.name, role: 'INTERVIEWER' }]) }),
      ]);
      expect((await get(`from=${day}&to=${day}&userId=${vy.id}`).expect(200)).body).toEqual([]);
      await get('from=2027-01-01&to=2027-02-01').expect(400);
      await get('from=2027-01-01').expect(400);
    });

    it('"Số lần dùng" của đề cộng buổi phỏng vấn, chỉ ở API phỏng vấn viên', async () => {
      const id = questionIds[0];
      const read = async (u: U, path: string) => ((await http().get(path).set(auth(u)).expect(200)).body as { id: string; sessionCount: number }[]).find((q) => q.id === id)!.sessionCount;
      const before = await read(host, '/interviewer/questions');
      await created('dem', { questionIds: [id] });
      expect(await read(host, '/interviewer/questions')).toBe(before + 1);
      expect(await read(admin, '/admin/questions')).toBe(0);
    });
  });

  describe('trang lời mời (công khai)', () => {
    it('xem: đủ thông tin cần biết, không lộ ghi chú, đề, quan sát viên hay email', async () => {
      const { token } = await created('xem', { interviewerIds: [ha.id], observerIds: [vy.id], questionIds, note: 'bí mật' });
      const r = await http().get(`/invites/${token}`).expect(200);
      expect(r.body).toMatchObject({
        candidateName: 'Nguyễn Lan',
        title: 'Phỏng vấn Backend',
        durationMin: 60,
        meetingUrl: 'https://meet.vd.vn/abc',
        interviewers: [host.name, ha.name],
        state: 'PENDING',
        canRespond: true,
        workspaceName: expect.any(String),
        retentionDays: expect.any(Number),
      });
      const text = JSON.stringify(r.body);
      for (const secret of ['bí mật', 'Đề 1', vy.name, '@test.vn']) expect(text).not.toContain(secret);
    });

    it('xác nhận rồi đổi ý: trang chi tiết đổi theo', async () => {
      const { id, token } = await created('tl');
      const answer = (a: string) => http().post(`/invites/${token}/respond`).send({ answer: a });
      expect((await answer('ACCEPTED').expect(200)).body).toEqual({ state: 'ACCEPTED' });
      expect((await detail(id)).invite).toMatchObject({ state: 'ACCEPTED', respondedAt: expect.any(String) });
      await answer('DECLINED').expect(200);
      expect((await detail(id)).invite.state).toBe('DECLINED');
      await answer('PENDING').expect(400);
    });

    it('token sai → 404; đã bắt đầu → 409 khi trả lời; đã kết thúc → 404', async () => {
      await http().get('/invites/khong-co').expect(404);
      await http().post('/invites/khong-co/respond').send({ answer: 'ACCEPTED' }).expect(404);
      const { id, token } = await created('het');
      await prisma.interview.update({ where: { id }, data: { startsAt: new Date(Date.now() - 60_000) } });
      expect((await http().get(`/invites/${token}`).expect(200)).body.canRespond).toBe(false);
      await http().post(`/invites/${token}/respond`).send({ answer: 'ACCEPTED' }).expect(409);
      await prisma.interviewInvite.update({ where: { interviewId: id }, data: { expiresAt: new Date(Date.now() - 1000) } });
      await http().get(`/invites/${token}`).expect(404);
    });

    it('tải file lịch', async () => {
      const { id, token } = await created('ics');
      const r = await http().get(`/invites/${token}/calendar`).expect(200);
      expect(r.headers['content-type']).toContain('text/calendar');
      expect(r.headers['content-disposition']).toContain('lich-phong-van.ics');
      expect(r.text).toContain(`UID:${id}@phong-van`);
    });
  });

  describe('thông báo cho phỏng vấn viên (spec trang-thai-va-thong-bao, giai đoạn 2)', () => {
    const MIN = 60_000;
    /** Thông báo về một buổi, dạng 'người:LOẠI'. */
    const about = async (interviewId: string) => {
      const names = new Map([host, ha, vy].map((u) => [u.id, u.name]));
      const rows = await prisma.notification.findMany({ where: { targetId: interviewId } });
      return rows.map((n) => `${names.get(n.userId)}:${n.type}`).sort();
    };
    const feed = async (u: U, status = 200) => (await http().get('/notifications').set(auth(u)).expect(status)).body;

    it('được thêm vào buổi → INTERVIEW_ASSIGNED cho người tham gia, trừ người tạo; kèm tên ứng viên, tên buổi, giờ', async () => {
      const startsAt = nextStart();
      const { id } = await created('tb-them', { startsAt: startsAt.toISOString(), interviewerIds: [ha.id], observerIds: [vy.id] });
      expect(await about(id)).toEqual([`${ha.name}:INTERVIEW_ASSIGNED`, `${vy.name}:INTERVIEW_ASSIGNED`]);
      const item = (await feed(ha)).items.find((n: { targetId: string }) => n.targetId === id);
      expect(item).toEqual({
        id: expect.any(String),
        type: 'INTERVIEW_ASSIGNED',
        targetId: id,
        readAt: null,
        createdAt: expect.any(String),
        interview: { candidateName: 'Nguyễn Lan', title: 'Phỏng vấn Backend', startsAt: startsAt.toISOString() },
      });
    });

    it('ứng viên trả lời → báo chủ trì; đổi ý qua lại vẫn tối đa một thông báo mỗi loại', async () => {
      const { id, token } = await created('tb-tl', { interviewerIds: [ha.id] });
      const answer = (a: string) => http().post(`/invites/${token}/respond`).send({ answer: a }).expect(200);
      await answer('ACCEPTED');
      expect(await about(id)).toEqual([`${ha.name}:INTERVIEW_ASSIGNED`, `${host.name}:INVITE_ACCEPTED`].sort());
      await answer('DECLINED');
      await answer('ACCEPTED');
      expect(await about(id)).toEqual([`${ha.name}:INTERVIEW_ASSIGNED`, `${host.name}:INVITE_ACCEPTED`, `${host.name}:INVITE_DECLINED`].sort());
    });

    it('còn 15 phút → INTERVIEW_SOON cho mọi người tham gia; chạy hai lần không nhân đôi; quá sớm hay đã bắt đầu thì không', async () => {
      const startsAt = nextStart();
      const { id } = await created('tb-nhac', { startsAt: startsAt.toISOString(), interviewerIds: [ha.id], observerIds: [vy.id] });
      const soon = async () => (await about(id)).filter((r) => r.endsWith('INTERVIEW_SOON'));
      const remind = (minutesBefore: number) => app.get(InterviewReminderService).remind(new Date(startsAt.getTime() - minutesBefore * MIN));
      await remind(16);
      await remind(0);
      expect(await soon()).toEqual([]);
      await remind(15);
      await remind(1);
      expect(await soon()).toEqual([host, ha, vy].map((u) => `${u.name}:INTERVIEW_SOON`).sort());
    });

    it('của ai người nấy đọc; quản trị viên → 403', async () => {
      const { id } = await created('tb-quyen', { interviewerIds: [ha.id] });
      const n = await prisma.notification.findFirstOrThrow({ where: { targetId: id, userId: ha.id } });
      expect((await feed(vy)).items.some((x: { id: string }) => x.id === n.id)).toBe(false);
      await http().post(`/notifications/${n.id}/read`).set(auth(vy)).expect(404);
      await http().post(`/notifications/${n.id}/read`).set(auth(ha)).expect(204);
      await feed(admin, 403);
      await http().get('/notifications/unread-count').set(auth(admin)).expect(403);
    });

    it('bị thu hồi vai trò: không còn thấy, đếm hay đánh dấu thông báo về buổi (không lộ tên ứng viên)', async () => {
      const u = await mkUser('thuhoi', 'INTERVIEWER');
      const { id } = await created('tb-thuhoi', { interviewerIds: [u.id] });
      await prisma.notification.create({ data: { userId: u.id, type: 'PRO_EXPIRED', targetId: 'cu' } });
      expect((await feed(u)).items.map((n: { type: string }) => n.type)).toEqual(['INTERVIEW_ASSIGNED']);
      await prisma.user.update({ where: { id: u.id }, data: { role: 'JOB_SEEKER' } });
      const after = await feed(u);
      expect(after.items.map((n: { type: string }) => n.type)).toEqual(['PRO_EXPIRED']);
      expect(after.unreadCount).toBe(1);
      const hidden = await prisma.notification.findFirstOrThrow({ where: { targetId: id, userId: u.id } });
      await http().post(`/notifications/${hidden.id}/read`).set(auth(u)).expect(404);
      await http().post('/notifications/read-all').set(auth(u)).expect(200);
      expect((await prisma.notification.findUniqueOrThrow({ where: { id: hidden.id } })).readAt).toBeNull();
    });

    it('xóa ứng viên (bấm xóa hoặc dọn quá hạn) → mất thông báo về các buổi của người đó, giữ của người khác', async () => {
      const keep = await created('tb-giu', { interviewerIds: [ha.id] });
      const a = await created('tb-xoa', { interviewerIds: [ha.id] });
      const { candidateId } = await prisma.interview.findUniqueOrThrow({ where: { id: a.id } });
      await http().delete(`/interviewer/candidates/${candidateId}`).set(auth(host)).expect(204);
      expect(await about(a.id)).toEqual([]);

      const b = await created('tb-don', { interviewerIds: [ha.id] });
      const long = new Date(Date.now() - 300 * DAY);
      const row = await prisma.interview.update({ where: { id: b.id }, data: { startsAt: long } });
      await prisma.candidate.update({ where: { id: row.candidateId }, data: { createdAt: long } });
      await app.get(RetentionService).purge(new Date());
      expect(await prisma.interview.count({ where: { id: b.id } })).toBe(0);
      expect(await about(b.id)).toEqual([]);
      expect(await about(keep.id)).toEqual([`${ha.name}:INTERVIEW_ASSIGNED`]);
    });
  });

  it('dọn dữ liệu: quá hạn tính từ buổi gần nhất, hoặc từ lúc tạo nếu chưa có buổi', async () => {
    const now = Date.now();
    const mk = async (tag: string, createdAgo: number, interviewAgo?: number) => {
      const c = await prisma.candidate.create({ data: { name: tag, email: mail(tag), position: 'x', searchText: tag, createdAt: new Date(now - createdAgo * DAY) } });
      if (interviewAgo !== undefined) {
        await prisma.interview.create({ data: { candidateId: c.id, title: 't', position: 'x', startsAt: new Date(now - interviewAgo * DAY), durationMin: 30, meetingUrl: 'https://a.vn', scorecardName: 'm', criteria: [] } });
      }
      return c.id;
    };
    // Cách xa mốc 30 và 180: test khác chạy song song có thể đang đổi số ngày lưu trong Cài đặt.
    const old = await mk('cu-chua-buoi', 200);
    const oldBoth = await mk('cu-buoi-cu', 300, 200);
    const recent = await mk('cu-buoi-moi', 300, 10);
    const fresh = await mk('moi', 10);
    await app.get(RetentionService).purge(new Date(now));
    const left = (await prisma.candidate.findMany({ where: { id: { in: [old, oldBoth, recent, fresh] } }, select: { id: true } })).map((c) => c.id);
    expect(left.sort()).toEqual([recent, fresh].sort());
  });
});
