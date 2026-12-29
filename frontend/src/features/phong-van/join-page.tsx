'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ApiError, authApi, inviteApi, workspaceLogoUrl, type InviteInfo, type PublicUser } from '@/lib/api';
import { clearToken, getToken, homeFor } from '@/lib/session';
import { messageOf } from '../luyen-tap/format';
import { StatusCard } from '../tai-khoan/status-card';

type State =
  | { kind: 'loading' }
  | { kind: 'failed'; message: string }
  | { kind: 'ready'; info: InviteInfo; session: { token: string; user: PublicUser } | null };

const LINK = 'inline-flex h-11 items-center justify-center rounded-md px-6 font-label text-label-lg';
const PRIMARY = `${LINK} bg-primary text-on-primary hover:bg-primary-text`;
const SECONDARY = `${LINK} border border-outline bg-surface-container text-on-surface hover:bg-surface-container-low`;

/** Phiên hết hạn thì coi như chưa đăng nhập; lỗi khác thì báo. */
async function currentSession() {
  const token = getToken();
  if (!token) return null;
  try {
    return { token, user: await authApi.me(token) };
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    clearToken();
    return null;
  }
}

/** /tham-gia/[token] (spec cai-dat-phong-van): xem lời mời khi chưa đăng nhập, nhận khi đã đăng nhập đúng email. */
export function JoinPage() {
  const { token } = useParams<{ token: string }>();
  return <JoinView token={token} />;
}

export function JoinView({ token }: { token: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const login = `/dang-nhap?next=${encodeURIComponent(`/tham-gia/${token}`)}`;

  useEffect(() => {
    let cancelled = false;
    Promise.all([inviteApi.info(token), currentSession()])
      .then(([info, session]) => !cancelled && setState({ kind: 'ready', info, session }))
      .catch((e: unknown) => !cancelled && setState({ kind: 'failed', message: messageOf(e) }));
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function accept(session: string) {
    setBusy(true);
    setError(null);
    try {
      await inviteApi.accept(session, token);
      router.replace(homeFor('INTERVIEWER'));
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  function switchAccount() {
    clearToken();
    router.replace(login);
  }

  if (state.kind === 'loading') {
    return (
      <StatusCard icon="hourglass_top" tone="primary" title="Đang mở lời mời…">
        <p>Vui lòng đợi trong giây lát.</p>
      </StatusCard>
    );
  }
  if (state.kind === 'failed') {
    return (
      <StatusCard icon="link_off" tone="error" title="Lời mời không dùng được">
        <Alert tone="error" className="w-full text-left">
          {state.message}
        </Alert>
        <p>Hãy nhờ người mời gửi lại lời mời mới.</p>
      </StatusCard>
    );
  }

  const { info, session } = state;
  const member = session !== null && session.user.role !== 'JOB_SEEKER';
  return (
    <StatusCard
      icon="group_add"
      tone="primary"
      badge={{ tone: 'accent', text: 'Lời mời' }}
      title={`${info.workspaceName} mời bạn làm phỏng vấn viên`}
      footer={
        !session ? (
          <>
            <Link href={login} className={PRIMARY}>
              Đăng nhập để nhận
            </Link>
            <Link href="/dang-ky" className={SECONDARY}>
              Đăng ký tài khoản
            </Link>
          </>
        ) : member ? (
          <Link href={homeFor(session.user.role)} className={PRIMARY}>
            Về trang chính
          </Link>
        ) : (
          <>
            <Button size="lg" fullWidth loading={busy} onClick={() => void accept(session.token)}>
              Nhận lời mời
            </Button>
            <Button variant="secondary" size="lg" fullWidth disabled={busy} onClick={switchAccount}>
              Dùng tài khoản khác
            </Button>
          </>
        )
      }
    >
      {info.hasLogo && (
        // Ảnh do quản trị tải lên, hiện nhỏ: không cần bộ tối ưu ảnh của Next.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={workspaceLogoUrl()} alt="" className="size-14 object-contain" />
      )}
      <p>
        Lời mời gửi tới <strong className="font-label text-label-lg text-on-surface">{info.emailMasked}</strong>. Bạn cần dùng tài khoản có
        đúng email này.
      </p>
      {!session && <p>Chưa có tài khoản thì đăng ký, xác minh email, rồi mở lại link trong thư mời.</p>}
      {session && <p>Đang đăng nhập: {session.user.email}</p>}
      {member ? (
        <Alert tone="info" className="w-full text-left">
          Tài khoản này đã là thành viên.
        </Alert>
      ) : (
        <Alert tone="warning" className="w-full text-left">
          Trong lúc là phỏng vấn viên, tài khoản này không luyện tập được. Dữ liệu luyện cũ còn nguyên và mở lại khi thôi vai trò.
        </Alert>
      )}
      {error && (
        <Alert tone="error" className="w-full text-left">
          {error}
        </Alert>
      )}
    </StatusCard>
  );
}
