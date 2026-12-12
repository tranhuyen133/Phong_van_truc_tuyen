'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ApiError, authApi } from '@/lib/api';
import { getToken, TRANG_SAU_DANG_NHAP } from '@/lib/session';
import { StatusCard } from './status-card';

/** Khớp giới hạn backend: mỗi địa chỉ tối đa 1 email xác minh / 60 giây. */
const RESEND_WAIT = 60;

type VerifyState = { kind: 'verifying' } | { kind: 'done' } | { kind: 'failed'; message: string };

/**
 * /xac-thuc-email
 * - Có ?token (bấm link trong email): gọi xác thực đúng một lần, rồi báo thành công hoặc link hỏng.
 * - Không có token: thẻ "Kiểm tra hộp thư", nút gửi lại khóa 60 giây. Không có ?email thì lấy email của tài khoản
 *   đang đăng nhập; chưa đăng nhập thì mời đăng nhập (không gửi email rỗng).
 */
export function VerifyEmail() {
  const searchParams = useSearchParams();
  // Đọc token một lần lúc mở trang: VerifyToken xóa token khỏi URL ngay sau đó,
  // nếu đọc lại từ URL thì trang sẽ quay về thẻ "Kiểm tra hộp thư" giữa chừng.
  const [token] = useState(() => searchParams.get('token'));
  return token ? <VerifyToken token={token} /> : <CheckInbox email={searchParams.get('email') ?? ''} />;
}

function VerifyToken({ token }: { token: string }) {
  const router = useRouter();
  const [state, setState] = useState<VerifyState>({ kind: 'verifying' });
  const started = useRef(false);

  useEffect(() => {
    // Strict Mode chạy effect 2 lần ở môi trường dev: chặn gọi API lần thứ hai.
    if (started.current) return;
    started.current = true;
    router.replace('/xac-thuc-email'); // không để token nằm lại trên thanh địa chỉ
    authApi
      .verifyEmail(token)
      .then(() => setState({ kind: 'done' }))
      .catch((err: unknown) =>
        setState({
          kind: 'failed',
          message: err instanceof ApiError ? err.messages.join(' ') : 'Link đã hết hạn hoặc không hợp lệ.',
        }),
      );
  }, [router, token]);

  if (state.kind === 'verifying') {
    return (
      <StatusCard icon="hourglass_top" tone="primary" title="Đang xác thực…">
        <p>Vui lòng đợi trong giây lát.</p>
      </StatusCard>
    );
  }

  if (state.kind === 'done') {
    return (
      <StatusCard
        icon="verified"
        tone="success"
        badge={{ tone: 'success', text: 'Thành công' }}
        title="Email đã được xác thực"
        footer={
          <Link
            href={TRANG_SAU_DANG_NHAP}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-6 font-label text-label-lg text-on-primary hover:bg-primary-text"
          >
            Tiếp tục
            <Icon name="arrow_forward" className="text-title-md" />
          </Link>
        }
      >
        <p>Tài khoản của bạn đã sẵn sàng để luyện phỏng vấn.</p>
      </StatusCard>
    );
  }

  return (
    <StatusCard
      icon="link_off"
      tone="error"
      badge={{ tone: 'error', text: 'Hết hạn' }}
      title="Link đã hết hạn hoặc không hợp lệ"
      footer={
        <Link
          href={getToken() ? '/xac-thuc-email' : '/dang-nhap?next=/xac-thuc-email'}
          className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-6 font-label text-label-lg text-on-primary hover:bg-primary-text"
        >
          {getToken() ? 'Gửi lại email xác thực' : 'Đăng nhập để gửi lại'}
        </Link>
      }
    >
      <Alert tone="error" className="w-full text-left">
        {state.message}
      </Alert>
      <p>Link xác thực chỉ dùng được trong 24 giờ. Bạn có thể yêu cầu một link mới.</p>
    </StatusCard>
  );
}

function CheckInbox({ email: emailFromUrl }: { email: string }) {
  const [email, setEmail] = useState(emailFromUrl);
  // null = chưa biết (render tĩnh chưa đọc được localStorage).
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  // Tính số giây còn lại từ một mốc thời gian, không đếm lùi bằng state: không bị trôi khi tab chạy nền.
  const [until, setUntil] = useState(() => Date.now() + RESEND_WAIT * 1000);
  const [wait, setWait] = useState(RESEND_WAIT);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const token = getToken();
    // Đồng bộ với trạng thái của trình duyệt (localStorage), không có cách đọc lúc render tĩnh.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSignedIn(token !== null);
    if (emailFromUrl || !token) return;
    let cancelled = false;
    authApi
      .me(token)
      .then((u) => !cancelled && setEmail(u.email))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [emailFromUrl]);

  useEffect(() => {
    const tick = () => setWait(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [until]);

  async function resend() {
    setSending(true);
    setNotice(null);
    try {
      await authApi.resendVerification(email);
      setNotice({ tone: 'success', text: 'Đã gửi lại email xác thực.' });
      setUntil(Date.now() + RESEND_WAIT * 1000);
    } catch (err) {
      const text =
        err instanceof ApiError && err.status === 429
          ? 'Bạn đã gửi quá nhiều lần, thử lại sau.'
          : err instanceof ApiError
            ? err.messages.join(' ')
            : 'Không kết nối được máy chủ. Vui lòng thử lại.';
      setNotice({ tone: 'error', text });
    } finally {
      setSending(false);
    }
  }

  const isGmail = email.toLowerCase().endsWith('@gmail.com');

  return (
    <StatusCard
      icon="mark_email_unread"
      tone="primary"
      badge={{ tone: 'accent', text: 'Chờ xác thực' }}
      title="Kiểm tra hộp thư của bạn"
      footer={
        <>
          {isGmail && (
            <a
              href="https://mail.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-6 font-label text-label-lg text-on-primary hover:bg-primary-text"
            >
              <Icon name="open_in_new" className="text-title-md" />
              Mở Gmail
            </a>
          )}
          {email ? (
            <Button variant="secondary" size="lg" fullWidth disabled={wait > 0} loading={sending} onClick={resend}>
              {wait > 0 ? `Gửi lại email (sau ${wait} giây)` : 'Gửi lại email'}
            </Button>
          ) : (
            signedIn === false && (
              <Link
                href="/dang-nhap?next=/xac-thuc-email"
                className="inline-flex h-11 items-center justify-center rounded-md border border-outline bg-surface-container px-6 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
              >
                Đăng nhập để gửi lại
              </Link>
            )
          )}
        </>
      }
    >
      <p>
        Mình đã gửi link xác thực tới{' '}
        {email ? <strong className="font-label text-label-lg text-on-surface">{email}</strong> : 'email bạn vừa đăng ký'}.
        Bấm vào link trong thư để kích hoạt tài khoản. Link có hiệu lực 24 giờ.
      </p>
      {notice && (
        <Alert tone={notice.tone} className="w-full text-left">
          {notice.text}
        </Alert>
      )}
    </StatusCard>
  );
}
