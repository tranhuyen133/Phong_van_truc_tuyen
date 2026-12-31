import { Inject, Injectable } from '@nestjs/common';
import { vnClock } from '../common/vn-time.js';
import { MAIL_TRANSPORT, type MailTransport } from './mail.types.js';

/** Dữ liệu tổng hợp cho email cảnh báo chi phí (FR-23). Không chứa dữ liệu của người dùng nào. */
export interface BudgetAlertData {
  /** Ngày 1 của tháng theo giờ Việt Nam, 'YYYY-MM-01'. */
  month: string;
  spentMicros: bigint;
  budgetMicros: bigint;
  /** Số buổi đã tạo trong tháng (tính cả buổi đã xóa). */
  sessionCount: number;
  /** Thời điểm tính số liệu. */
  at: Date;
}

export interface InterviewInviteMail {
  workspaceName: string;
  language: 'vi' | 'en';
  retentionDays: number;
  candidateName: string;
  title: string;
  startsAt: Date;
  durationMin: number;
  /** Tên chủ trì và người phỏng vấn cùng. */
  interviewers: string[];
  meetingUrl: string;
  token: string;
  /** Nội dung file .ics. */
  ics: string;
  /** Email chủ trì; null khi chủ trì đã xóa tài khoản. */
  replyTo: string | null;
}

/** Tên ứng dụng trong email (tiêu đề, chữ ký, tên người gửi). Đọc lúc gửi để đổi bằng biến môi trường. */
export function appName(env: NodeJS.ProcessEnv = process.env): string {
  return env.APP_NAME?.trim() || 'Luyện phỏng vấn với AI';
}

/** micro-USD → '16,20' (kiểu Việt Nam: dấu phẩy thập phân, dấu chấm ngăn hàng nghìn). */
const usd = (micros: bigint) =>
  (Number(micros) / 1_000_000).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** '14/12/2026 21:05' theo giờ Việt Nam. */
function vnDateTime(at: Date): string {
  const d = vnClock(at);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** 99000 → "99.000 đ" (không phụ thuộc ICU của máy). */
export const vnd = (n: number) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} đ`;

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
      subject: `Xác minh email cho tài khoản ${appName()}`,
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
      subject: `Đặt lại mật khẩu ${appName()}`,
      intro: 'Có người (có thể là bạn) vừa yêu cầu đặt lại mật khẩu. Bấm vào link dưới đây để đặt mật khẩu mới.',
      button: 'Đặt mật khẩu mới',
      link,
      expiry: 'Link có hiệu lực trong 1 giờ và chỉ dùng được một lần.',
      ignore: 'Nếu bạn không yêu cầu, hãy bỏ qua email này; mật khẩu của bạn không đổi.',
    });
  }

  /** Spec cai-dat-phong-van: mời làm phỏng vấn viên, theo ngôn ngữ đã chọn ở Cài đặt. Token nằm trong đường dẫn. */
  sendMemberInvite(to: string, d: { workspaceName: string; language: 'vi' | 'en'; token: string }): Promise<void> {
    const link = `${this.base()}/tham-gia/${encodeURIComponent(d.token)}`;
    const c =
      d.language === 'en'
        ? {
            subject: `You are invited to join ${d.workspaceName} as an interviewer`,
            hello: 'Hello,',
            intro: `${d.workspaceName} invites you to join as an interviewer on ${appName()}. Sign in or register with this email address, then open the link below.`,
            button: 'View invitation',
            expiry: 'The link works for 7 days and can be used once.',
            ignore: 'If you do not know this organization, you can ignore this email.',
          }
        : {
            subject: `${d.workspaceName} mời bạn làm phỏng vấn viên`,
            hello: 'Chào bạn,',
            intro: `${d.workspaceName} mời bạn làm phỏng vấn viên trên ${appName()}. Hãy đăng nhập hoặc đăng ký bằng đúng địa chỉ email này, rồi mở link dưới đây.`,
            button: 'Xem lời mời',
            expiry: 'Link có hiệu lực trong 7 ngày và chỉ dùng được một lần.',
            ignore: 'Nếu bạn không biết tổ chức này, hãy bỏ qua email này.',
          };
    const text = [c.hello, '', c.intro, '', link, '', c.expiry, c.ignore, '', appName()].join('\n');
    const html = [
      `<p>${escapeHtml(c.hello)}</p>`,
      `<p>${escapeHtml(c.intro)}</p>`,
      `<p><a href="${escapeHtml(link)}">${escapeHtml(c.button)}</a></p>`,
      `<p>${escapeHtml(c.expiry)}<br>${escapeHtml(c.ignore)}</p>`,
      `<p>${escapeHtml(appName())}</p>`,
    ].join('\n');
    return this.transport.send({ to, subject: c.subject, text, html });
  }

  /**
   * Spec khong-gian-phong-van-vien: mời ứng viên, kèm file lịch và thông báo xử lý dữ liệu (Nghị định 13: ứng viên không tự đăng ký
   * nên thư đầu tiên phải nói rõ ai lưu gì, để làm gì, bao lâu, xóa thế nào).
   */
  sendInterviewInvite(to: string, d: InterviewInviteMail): Promise<void> {
    const link = `${this.base()}/loi-moi/${encodeURIComponent(d.token)}`;
    const policy = `${this.base()}/chinh-sach-du-lieu`;
    const when = vnDateTime(d.startsAt);
    const c =
      d.language === 'en'
        ? {
            subject: `Interview invitation from ${d.workspaceName}: ${d.title}`,
            hello: `Hello ${d.candidateName},`,
            intro: `${d.workspaceName} invites you to an interview.`,
            facts: [
              `Interview: ${d.title}`,
              `Time: ${when} (Vietnam time, UTC+7), ${d.durationMin} minutes`,
              `Interviewers: ${d.interviewers.join(', ')}`,
            ],
            meeting: 'Meeting link',
            respond: 'Confirm or decline',
            privacy:
              `${d.workspaceName} stores your name, email and the notes of this interview to organize and assess it. ` +
              `The data is deleted automatically ${d.retentionDays} days after your latest interview.` +
              (d.replyTo ? ' To have it deleted earlier, reply to this email.' : ''),
            policy: 'Privacy policy',
          }
        : {
            subject: `${d.workspaceName} mời bạn phỏng vấn: ${d.title}`,
            hello: `Chào ${d.candidateName},`,
            intro: `${d.workspaceName} mời bạn tham gia một buổi phỏng vấn.`,
            facts: [
              `Buổi: ${d.title}`,
              `Thời gian: ${when} (giờ Việt Nam), ${d.durationMin} phút`,
              `Người phỏng vấn: ${d.interviewers.join(', ')}`,
            ],
            meeting: 'Link họp',
            respond: 'Xác nhận hoặc từ chối',
            privacy:
              `${d.workspaceName} lưu họ tên, email của bạn và ghi chép của buổi này để tổ chức và đánh giá buổi phỏng vấn. ` +
              `Dữ liệu tự xóa sau ${d.retentionDays} ngày kể từ buổi gần nhất của bạn.` +
              (d.replyTo ? ' Muốn xóa sớm hơn, bạn trả lời email này.' : ''),
            policy: 'Chính sách dữ liệu',
          };
    const text = [
      c.hello,
      '',
      c.intro,
      ...c.facts,
      `${c.meeting}: ${d.meetingUrl}`,
      '',
      `${c.respond}: ${link}`,
      '',
      c.privacy,
      `${c.policy}: ${policy}`,
      '',
      appName(),
    ].join('\n');
    const anchor = (href: string, label: string) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
    const html = [
      `<p>${escapeHtml(c.hello)}</p>`,
      `<p>${escapeHtml(c.intro)}</p>`,
      `<ul>${c.facts.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}<li>${escapeHtml(c.meeting)}: ${anchor(d.meetingUrl, d.meetingUrl)}</li></ul>`,
      `<p>${anchor(link, c.respond)}</p>`,
      `<p>${escapeHtml(c.privacy)} ${anchor(policy, c.policy)}</p>`,
      `<p>${escapeHtml(appName())}</p>`,
    ].join('\n');
    return this.transport.send({
      to,
      subject: c.subject,
      text,
      html,
      ...(d.replyTo ? { replyTo: d.replyTo } : {}),
      attachments: [{ filename: 'lich-phong-van.ics', content: d.ics, contentType: 'text/calendar; charset=utf-8; method=PUBLISH' }],
    });
  }

  /** FR-23: báo quản trị chi phí AI tháng đã chạm 80% trần. Chỉ số liệu tổng hợp, không có link hay dữ liệu người dùng. */
  sendBudgetAlert(to: string, d: BudgetAlertData): Promise<void> {
    const [year, month] = d.month.split('-');
    // Làm tròn xuống: 79,9% không được báo thành 80%.
    const pct = d.budgetMicros > 0n ? Number((d.spentMicros * 100n) / d.budgetMicros) : 0;
    const name = appName();
    const subject = `[${name}] Chi phí AI tháng ${month}/${year} đã dùng ${pct}% trần`;
    // Hai mảng riêng: thêm hay đổi một dòng không làm lệch cấu trúc HTML.
    const summary = [
      `Chi phí AI tháng ${month}/${year} đã dùng ${usd(d.spentMicros)} / ${usd(d.budgetMicros)} USD (${pct}%), tính tới ${vnDateTime(d.at)} (giờ Việt Nam).`,
      `Số buổi luyện đã tạo trong tháng: ${d.sessionCount} (tính cả buổi đã xóa).`,
      'Khi chạm 100%, tạo buổi và gửi lượt mới sẽ trả 503 cho mọi người dùng tới hết tháng.',
      'Việc có thể làm:',
    ];
    const actions = [
      'Nạp thêm tiền tài khoản Anthropic rồi nâng AI_MONTHLY_BUDGET_USD.',
      'Cho Haiku chấm thử 20 buổi mẫu, so với Sonnet trước khi đổi mô hình chấm.',
    ];
    const footer = 'Email này gửi tối đa một lần mỗi tháng.';
    const text = [...summary, ...actions.map((a) => `- ${a}`), '', footer, name].join('\n');
    const html = [
      ...summary.map((l) => `<p>${escapeHtml(l)}</p>`),
      `<ul>${actions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>`,
      `<p>${escapeHtml(footer)}<br>${escapeHtml(name)}</p>`,
    ].join('\n');
    return this.transport.send({ to, subject, text, html });
  }

  /** Spec goi-tra-phi: xác nhận đã bật Pro sau khi nhận webhook thanh toán. Không có link đăng nhập (tránh giống email lừa). */
  sendProActivated(to: string, name: string, d: { orderCode: number; amountVnd: number; proUntil: Date }): Promise<void> {
    const app = appName();
    const lines = [
      `Chào ${name},`,
      `Bạn đã thanh toán ${vnd(d.amountVnd)} cho gói Pro 30 ngày (mã đơn ${d.orderCode}).`,
      `Gói Pro có hiệu lực đến ${vnDateTime(d.proUntil)} (giờ Việt Nam).`,
      'Gói không tự gia hạn; khi gần hết hạn chúng tôi sẽ nhắc bạn.',
      app,
    ];
    return this.transport.send({
      to,
      subject: `[${app}] Đã kích hoạt gói Pro`,
      text: lines.join('\n'),
      html: lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('\n'),
    });
  }

  /** Spec goi-tra-phi: nhắc Pro sắp hết hạn (gói không tự gia hạn). Không có link (tránh giống email lừa). */
  sendProExpiring(to: string, name: string, proUntil: Date): Promise<void> {
    const app = appName();
    const lines = [
      `Chào ${name},`,
      `Gói Pro của bạn hết hạn lúc ${vnDateTime(proUntil)} (giờ Việt Nam).`,
      'Gói không tự gia hạn. Muốn dùng tiếp, bạn vào trang Gói trên ứng dụng để gia hạn thêm 30 ngày (cộng dồn vào hạn hiện tại).',
      'Hết hạn, bạn vẫn luyện được với gói miễn phí; buổi cũ và nhận xét giữ nguyên.',
      app,
    ];
    return this.transport.send({
      to,
      subject: `[${app}] Gói Pro sắp hết hạn`,
      text: lines.join('\n'),
      html: lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('\n'),
    });
  }

  /** Spec goi-tra-phi: báo quản trị đơn có số tiền chuyển khác giá đơn (không bật Pro, xử lý tay). Không có dữ liệu cá nhân. */
  sendPaymentMismatch(to: string, d: { orderCode: number; expectedVnd: number; paidVnd: number }): Promise<void> {
    const app = appName();
    const lines = [
      `Đơn ${d.orderCode}: payOS báo đã nhận ${vnd(d.paidVnd)}, giá đơn là ${vnd(d.expectedVnd)}.`,
      'Đơn chuyển sang AMOUNT_MISMATCH, chưa bật Pro. Kiểm tra giao dịch trên my.payos.vn, rồi cấp Pro thủ công hoặc hoàn tiền.',
      app,
    ];
    return this.transport.send({
      to,
      subject: `[${app}] Đơn ${d.orderCode} lệch số tiền`,
      text: lines.join('\n'),
      html: lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('\n'),
    });
  }

  private base(): string {
    return (process.env.APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
  }

  private link(path: string, token: string): string {
    return `${this.base()}${path}?token=${encodeURIComponent(token)}`;
  }

  private compose(
    to: string,
    name: string,
    c: { subject: string; intro: string; button: string; link: string; expiry: string; ignore: string },
  ): Promise<void> {
    const text = [`Chào ${name},`, '', c.intro, '', c.link, '', c.expiry, c.ignore, '', appName()].join('\n');
    const html = [
      `<p>Chào ${escapeHtml(name)},</p>`,
      `<p>${escapeHtml(c.intro)}</p>`,
      `<p><a href="${escapeHtml(c.link)}">${escapeHtml(c.button)}</a></p>`,
      `<p>${escapeHtml(c.expiry)}<br>${escapeHtml(c.ignore)}</p>`,
      `<p>${escapeHtml(appName())}</p>`,
    ].join('\n');
    return this.transport.send({ to, subject: c.subject, text, html });
  }
}
