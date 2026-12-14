import { Inject, Injectable } from '@nestjs/common';
import { MAIL_TRANSPORT, type MailTransport } from './mail.types.js';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Dựng nội dung email tài khoản (tiếng Việt) rồi giao cho transport gửi.
 * Link dùng APP_URL (biến môi trường), không lấy từ header request, để không bị giả mạo Host.
 */
@Injectable()
export class MailService {
  constructor(@Inject(MAIL_TRANSPORT) private readonly transport: MailTransport) {}

  sendVerifyEmail(to: string, name: string, token: string): Promise<void> {
    const link = this.link('/xac-thuc-email', token);
    return this.compose(to, name, {
      subject: 'Xác minh email cho tài khoản InterviewHub',
      intro: 'Bấm vào link dưới đây để xác minh email và bắt đầu luyện phỏng vấn.',
      button: 'Xác minh email',
      link,
      expiry: 'Link có hiệu lực trong 24 giờ.',
      ignore: 'Nếu bạn không đăng ký tài khoản, hãy bỏ qua email này.',
    });
  }

  sendResetPassword(to: string, name: string, token: string): Promise<void> {
    const link = this.link('/dat-lai-mat-khau', token);
    return this.compose(to, name, {
      subject: 'Đặt lại mật khẩu InterviewHub',
      intro: 'Có người (có thể là bạn) vừa yêu cầu đặt lại mật khẩu. Bấm vào link dưới đây để đặt mật khẩu mới.',
      button: 'Đặt mật khẩu mới',
      link,
      expiry: 'Link có hiệu lực trong 1 giờ và chỉ dùng được một lần.',
      ignore: 'Nếu bạn không yêu cầu, hãy bỏ qua email này; mật khẩu của bạn không đổi.',
    });
  }

  private link(path: string, token: string): string {
    const base = (process.env.APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
    return `${base}${path}?token=${encodeURIComponent(token)}`;
  }

  private compose(
    to: string,
    name: string,
    c: { subject: string; intro: string; button: string; link: string; expiry: string; ignore: string },
  ): Promise<void> {
    const text = [`Chào ${name},`, '', c.intro, '', c.link, '', c.expiry, c.ignore, '', 'InterviewHub'].join('\n');
    const html = [
      `<p>Chào ${escapeHtml(name)},</p>`,
      `<p>${escapeHtml(c.intro)}</p>`,
      `<p><a href="${escapeHtml(c.link)}">${escapeHtml(c.button)}</a></p>`,
      `<p>${escapeHtml(c.expiry)}<br>${escapeHtml(c.ignore)}</p>`,
      '<p>InterviewHub</p>',
    ].join('\n');
    return this.transport.send({ to, subject: c.subject, text, html });
  }
}
