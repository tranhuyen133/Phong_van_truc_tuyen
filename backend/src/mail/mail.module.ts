import { Global, Logger, Module } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { MailService } from './mail.service.js';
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
        const port = Number(process.env.SMTP_PORT ?? 587);
        const user = process.env.SMTP_USER;
        const transporter = nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: user ? { user, pass: process.env.SMTP_PASS ?? '' } : undefined,
        });
        return new SmtpMailTransport(transporter, process.env.MAIL_FROM ?? 'InterviewHub <no-reply@localhost>');
      },
    },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
