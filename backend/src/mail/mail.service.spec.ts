import { MailService } from './mail.service.js';
import type { MailMessage, MailTransport } from './mail.types.js';

describe('MailService', () => {
  const sent: MailMessage[] = [];
  const transport: MailTransport = { send: async (m) => void sent.push(m) };
  const svc = new MailService(transport);

  beforeEach(() => {
    sent.length = 0;
    process.env.APP_URL = 'https://luyen.vn/';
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
});
