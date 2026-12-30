import { createMailTransport, mailFrom, smtpMessage, smtpOptions } from './mail.module.js';

describe('createMailTransport', () => {
  it('thiếu SMTP_HOST với NODE_ENV production, " production " hoặc sai chính tả (Production) → báo lỗi (cùng cách hiểu với env-check)', () => {
    for (const nodeEnv of ['production', ' production ', 'Production']) {
      expect(() => createMailTransport({ NODE_ENV: nodeEnv }), nodeEnv).toThrow(/SMTP_HOST/);
    }
  });

  it('dev/test/chưa đặt thiếu SMTP_HOST → không lỗi (in email ra log)', () => {
    for (const nodeEnv of ['development', 'test', undefined]) {
      expect(() => createMailTransport({ NODE_ENV: nodeEnv }), String(nodeEnv)).not.toThrow();
    }
  });
});

describe('smtpOptions', () => {
  it('thời gian chờ nhỏ hơn hẳn ngưỡng giành lại 5 phút của cảnh báo chi phí: kết nối 10s, chào 10s, socket 30s', () => {
    const o = smtpOptions({ SMTP_HOST: 'smtp.vd.vn' });
    expect(o).toMatchObject({ host: 'smtp.vd.vn', connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000 });
  });

  it('cổng mặc định 587 không mã hóa ngay; cổng 465 dùng secure; có SMTP_USER thì có auth', () => {
    expect(smtpOptions({ SMTP_HOST: 'h' })).toMatchObject({ port: 587, secure: false, auth: undefined });
    expect(smtpOptions({ SMTP_HOST: 'h', SMTP_PORT: '465', SMTP_USER: 'u', SMTP_PASS: 'p' })).toMatchObject({
      port: 465,
      secure: true,
      auth: { user: 'u', pass: 'p' },
    });
  });
});

describe('mailFrom', () => {
  it('MAIL_FROM đặt thì dùng nguyên giá trị; không đặt thì tên người gửi là APP_NAME (mặc định "Luyện phỏng vấn với AI")', () => {
    expect(mailFrom({ MAIL_FROM: 'Ban tổ chức <hi@luyen.vn>' })).toBe('Ban tổ chức <hi@luyen.vn>');
    expect(mailFrom({})).toBe('Luyện phỏng vấn với AI <no-reply@localhost>');
    expect(mailFrom({ APP_NAME: 'Luyện Pro' })).toBe('Luyện Pro <no-reply@localhost>');
  });
});

describe('smtpMessage', () => {
  const base = { to: 'a@b.vn', subject: 'S', text: 'T', html: 'H' };

  it('email thường: không có trường đính kèm hay trả lời', () => {
    expect(smtpMessage('Ứng dụng <x@y.vn>', base)).toEqual({ from: 'Ứng dụng <x@y.vn>', ...base });
  });

  it('có file đính kèm và địa chỉ trả lời thì chuyển đủ cho nodemailer', () => {
    const attachments = [{ filename: 'lich.ics', content: 'BEGIN', contentType: 'text/calendar' }];
    expect(smtpMessage('x@y.vn', { ...base, replyTo: 'minh@vd.vn', attachments })).toMatchObject({ replyTo: 'minh@vd.vn', attachments });
  });
});
