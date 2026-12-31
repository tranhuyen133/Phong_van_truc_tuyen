/** Một email đã dựng xong, sẵn sàng gửi. */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Bấm "Trả lời" thì thư về địa chỉ này. */
  replyTo?: string;
  attachments?: MailAttachment[];
}

export interface MailAttachment {
  filename: string;
  content: string;
  contentType: string;
}

/** Cách gửi thật sự (SMTP, in ra log, hộp thư giả trong test). */
export interface MailTransport {
  send(message: MailMessage): Promise<void>;
}

export const MAIL_TRANSPORT = Symbol('MAIL_TRANSPORT');
