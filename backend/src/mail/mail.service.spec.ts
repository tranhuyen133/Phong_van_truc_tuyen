import { MailService } from './mail.service.js';
import type { MailMessage, MailTransport } from './mail.types.js';

describe('MailService', () => {
  const sent: MailMessage[] = [];
  const transport: MailTransport = { send: async (m) => void sent.push(m) };
  const svc = new MailService(transport);

  beforeEach(() => {
    sent.length = 0;
    process.env.APP_URL = 'https://luyen.vn/';
    delete process.env.APP_NAME;
  });

  it('tên ứng dụng: mặc định "Luyện phỏng vấn với AI" ở tiêu đề và chữ ký của cả 3 loại email, không còn "InterviewHub"', async () => {
    await svc.sendVerifyEmail('a@b.vn', 'An', 'x');
    await svc.sendResetPassword('a@b.vn', 'An', 'x');
    await svc.sendBudgetAlert('admin@b.vn', {
      month: '2026-12-01',
      spentMicros: 16_200_000n,
      budgetMicros: 20_000_000n,
      sessionCount: 1,
      at: new Date('2026-12-14T14:05:00.000Z'),
    });
    expect(sent).toHaveLength(3);
    for (const m of sent) {
      expect(m.subject).toContain('Luyện phỏng vấn với AI');
      expect(m.text.trimEnd().endsWith('Luyện phỏng vấn với AI')).toBe(true);
      expect(m.html).toContain('Luyện phỏng vấn với AI');
      expect(`${m.subject}${m.text}${m.html}`).not.toContain('InterviewHub');
    }
  });

  it('APP_NAME đặt thì dùng tên đó (HTML được thoát ký tự)', async () => {
    process.env.APP_NAME = 'Luyện <Pro>';
    await svc.sendResetPassword('a@b.vn', 'An', 'x');
    expect(sent[0].subject).toContain('Luyện <Pro>');
    expect(sent[0].text).toContain('Luyện <Pro>');
    expect(sent[0].html).toContain('Luyện &lt;Pro&gt;');
    expect(sent[0].html).not.toContain('Luyện <Pro>');
  });

  it('email xác minh: link dùng APP_URL (bỏ / cuối), có cả bản chữ và HTML, hạn 24 giờ', async () => {
    await svc.sendVerifyEmail('a@b.vn', 'An <b>', 'tok_en-1');
    expect(sent).toHaveLength(1);
    const m = sent[0];
    expect(m.to).toBe('a@b.vn');
    expect(m.subject).toMatch(/xác minh/i);
    expect(m.text).toContain('https://luyen.vn/xac-thuc-email?token=tok_en-1');
    expect(m.text).toMatch(/24 giờ/);
    expect(m.html).toContain('href="https://luyen.vn/xac-thuc-email?token=tok_en-1"');
    // Tên người dùng được thoát ký tự HTML.
    expect(m.html).toContain('An &lt;b&gt;');
    expect(m.html).not.toContain('An <b>');
  });

  it('email đặt lại mật khẩu: link /dat-lai-mat-khau, hạn 1 giờ', async () => {
    await svc.sendResetPassword('a@b.vn', 'An', 'abc');
    expect(sent[0].subject).toMatch(/đặt lại mật khẩu/i);
    expect(sent[0].text).toContain('https://luyen.vn/dat-lai-mat-khau?token=abc');
    expect(sent[0].text).toMatch(/1 giờ/);
  });

  it('không có APP_URL → dùng http://localhost:3000', async () => {
    delete process.env.APP_URL;
    await svc.sendVerifyEmail('a@b.vn', 'An', 'x');
    expect(sent[0].text).toContain('http://localhost:3000/xac-thuc-email?token=x');
  });

  describe('email cảnh báo chi phí AI (FR-23)', () => {
    const data = {
      month: '2026-12-01',
      spentMicros: 16_200_000n,
      budgetMicros: 20_000_000n,
      sessionCount: 412,
      at: new Date('2026-12-14T14:05:00.000Z'), // 21:05 giờ Việt Nam
    };

    it('tiêu đề có tháng và phần trăm; thân có số đã dùng/trần, phần trăm, thời điểm giờ VN, số buổi, việc nên làm', async () => {
      await svc.sendBudgetAlert('admin@luyen.vn', data);
      expect(sent).toHaveLength(1);
      const m = sent[0];
      expect(m.to).toBe('admin@luyen.vn');
      expect(m.subject).toBe('[Luyện phỏng vấn với AI] Chi phí AI tháng 12/2026 đã dùng 81% trần');
      for (const body of [m.text, m.html]) {
        expect(body).toContain('16,20 / 20,00 USD');
        expect(body).toContain('81%');
        expect(body).toContain('14/12/2026 21:05');
        expect(body).toContain('412');
        expect(body).toMatch(/503/);
        expect(body).toMatch(/AI_MONTHLY_BUDGET_USD/);
        expect(body).toMatch(/Haiku/);
      }
    });

    it('phần trăm làm tròn xuống (không báo 80% khi mới 79,9%); số tiền lớn có dấu chấm ngăn hàng nghìn', async () => {
      await svc.sendBudgetAlert('admin@luyen.vn', { ...data, spentMicros: 1_599_900_000n, budgetMicros: 2_000_000_000n });
      expect(sent[0].subject).toContain('79%');
      expect(sent[0].text).toContain('1.599,90 / 2.000,00 USD');
    });

    it('đúng 80% thì báo 80%; trần = 0 không lỗi (báo 0%)', async () => {
      await svc.sendBudgetAlert('admin@luyen.vn', { ...data, spentMicros: 16_000_000n });
      await svc.sendBudgetAlert('admin@luyen.vn', { ...data, budgetMicros: 0n });
      expect(sent[0].subject).toContain('đã dùng 80% trần');
      expect(sent[1].subject).toContain('đã dùng 0% trần');
    });

    it('HTML: tên ứng dụng được thoát ký tự; 4 đoạn tóm tắt và danh sách 2 việc nên làm, khớp bản chữ', async () => {
      process.env.APP_NAME = 'Luyện <b>AI</b>';
      await svc.sendBudgetAlert('admin@luyen.vn', data);
      const { html, text } = sent[0];
      expect(html).toContain('Luyện &lt;b&gt;AI&lt;/b&gt;');
      expect(html).not.toContain('<b>AI</b>');
      const items = [...html.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]);
      expect(items).toHaveLength(2);
      for (const item of items) expect(text).toContain(`- ${item}`);
      expect(html.match(/<p>/g)).toHaveLength(5); // 4 đoạn tóm tắt + đoạn chữ ký
    });

    it('chỉ chứa dữ liệu tổng hợp truyền vào: không có link, không có lời chào theo tên người dùng', async () => {
      await svc.sendBudgetAlert('admin@luyen.vn', data);
      expect(sent[0].text).not.toMatch(/https?:\/\//);
      expect(sent[0].text).not.toMatch(/^Chào /m);
      expect(sent[0].html).not.toMatch(/https?:\/\//);
      expect(sent[0].html).not.toMatch(/Chào /);
    });
  });

  describe('sendInterviewInvite (spec khong-gian-phong-van-vien)', () => {
    const data = {
      workspaceName: 'Công ty <Demo>',
      language: 'vi' as const,
      retentionDays: 90,
      candidateName: 'Nguyễn Lan',
      title: 'Phỏng vấn Backend',
      startsAt: new Date('2027-01-05T07:00:00.000Z'),
      durationMin: 60,
      interviewers: ['Trần Minh', 'Phạm Hà'],
      meetingUrl: 'https://meet.vd.vn/abc?x=1&y=2',
      token: 'tok_1',
      ics: 'BEGIN:VCALENDAR',
      replyTo: 'minh@vd.vn' as string | null,
    };

    it('tiếng Việt: giờ Việt Nam, link xác nhận, link họp, file lịch, trả lời về chủ trì; HTML được thoát', async () => {
      await svc.sendInterviewInvite('lan@vd.vn', data);
      const m = sent[0];
      expect(m.subject).toBe('Công ty <Demo> mời bạn phỏng vấn: Phỏng vấn Backend');
      expect(m.text).toContain('Chào Nguyễn Lan');
      expect(m.text).toContain('05/01/2027 14:00 (giờ Việt Nam), 60 phút');
      expect(m.text).toContain('Trần Minh, Phạm Hà');
      expect(m.text).toContain('https://luyen.vn/loi-moi/tok_1');
      expect(m.text).toContain('https://meet.vd.vn/abc?x=1&y=2');
      expect(m.html).toContain('Công ty &lt;Demo&gt;');
      expect(m.html).toContain('href="https://meet.vd.vn/abc?x=1&amp;y=2"');
      expect(m.replyTo).toBe('minh@vd.vn');
      expect(m.attachments).toEqual([
        { filename: 'lich-phong-van.ics', content: 'BEGIN:VCALENDAR', contentType: 'text/calendar; charset=utf-8; method=PUBLISH' },
      ]);
    });

    it('nêu ai lưu dữ liệu, để làm gì, bao lâu, cách yêu cầu xóa (Nghị định 13)', async () => {
      await svc.sendInterviewInvite('lan@vd.vn', data);
      const { text } = sent[0];
      expect(text).toContain('Công ty <Demo> lưu họ tên, email');
      expect(text).toContain('để tổ chức và đánh giá buổi phỏng vấn');
      expect(text).toContain('90 ngày');
      expect(text).toMatch(/trả lời email này/i);
      expect(text).toContain('https://luyen.vn/chinh-sach-du-lieu');
    });

    it('tiếng Anh', async () => {
      await svc.sendInterviewInvite('lan@vd.vn', { ...data, language: 'en' });
      expect(sent[0].subject).toBe('Interview invitation from Công ty <Demo>: Phỏng vấn Backend');
      expect(sent[0].text).toContain('05/01/2027 14:00 (Vietnam time, UTC+7), 60 minutes');
      expect(sent[0].text).toContain('90 days');
      expect(sent[0].text).toMatch(/reply to this email/i);
    });

    it('không còn chủ trì thì không có địa chỉ trả lời', async () => {
      await svc.sendInterviewInvite('lan@vd.vn', { ...data, replyTo: null });
      expect(sent[0].replyTo).toBeUndefined();
      expect(sent[0].text).not.toMatch(/trả lời email này/i);
    });
  });
});
