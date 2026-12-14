import { Global, Logger, Module } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport/index.js';
import { appName, MailService } from './mail.service.js';
import { MAIL_TRANSPORT, type MailMessage, type MailTransport } from './mail.types.js';

/** Không có SMTP_HOST (máy dev, CI): in email ra log để lấy link, không gửi đi đâu. */
class LogMailTransport implements MailTransport {
  private readonly log = new Logger('Mail (dev)');
  async send(m: MailMessage): Promise<void> {
    this.log.log(`Tới ${m.to} | ${m.subject}\n${m.text}`);
  }
}

class SmtpMailTransport implements MailTransport {
  constructor(
    private readonly transporter: Transporter,
    private readonly from: string,
  ) {}
  async send(m: MailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.from, to: m.to, subject: m.subject, text: m.text, html: m.html });
  }
}

/**
 * Cấu hình SMTP. Thời gian chờ phải nhỏ hơn hẳn ngưỡng giành lại 5 phút của cảnh báo chi phí (FR-23), nếu không
 * một lần gửi treo có thể khiến tiến trình khác giành lại và gửi trùng. Mặc định của nodemailer là tới 10 phút.
 */
export function smtpOptions(env: NodeJS.ProcessEnv): SMTPTransport.Options {
  const port = Number(env.SMTP_PORT ?? 587);
  const user = env.SMTP_USER;
  return {
    host: env.SMTP_HOST?.trim(),
    port,
    secure: port === 465,
    auth: user ? { user, pass: env.SMTP_PASS ?? '' } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  };
}

/** Địa chỉ người gửi: MAIL_FROM nếu có, không thì tên ứng dụng (APP_NAME) với địa chỉ no-reply cục bộ. */
export function mailFrom(env: NodeJS.ProcessEnv): string {
  return env.MAIL_FROM?.trim() || `${appName(env)} <no-reply@localhost>`;
}

@Global()
@Module({
  providers: [
    {
      provide: MAIL_TRANSPORT,
      useFactory: (): MailTransport => {
        const host = process.env.SMTP_HOST?.trim();
        if (!host) {
          if (process.env.NODE_ENV === 'production') throw new Error('Thiếu biến môi trường SMTP_HOST');
          new Logger('MailModule').warn('Chưa có SMTP_HOST: email sẽ được in ra log thay vì gửi đi.');
          return new LogMailTransport();
        }
        const transporter = nodemailer.createTransport(smtpOptions(process.env));
        return new SmtpMailTransport(transporter, mailFrom(process.env));
      },
    },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
