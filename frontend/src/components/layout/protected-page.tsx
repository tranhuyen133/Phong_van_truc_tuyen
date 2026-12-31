'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, authApi, type PublicUser, type Role } from '@/lib/api';
import { clearToken, getToken, homeFor } from '@/lib/session';
import { AppShell } from './app-shell';

export interface AppSession {
  token: string;
  user: PublicUser;
}

/**
 * Trang cần đăng nhập: không có token hoặc token hết hạn (401) thì về /dang-nhap;
 * có rồi thì bọc nội dung trong khung ứng dụng. Sai vai trò (mặc định trang của người tìm việc) thì về trang chính
 * của vai trò đó: quản trị về /quan-tri, người tìm việc về /trang-chu (spec quan-tri-chi-phi).
 * `role` là mảng: vai trò nào trong đó cũng vào được (khai báo mảng ngoài component để không tải lại mỗi lần vẽ).
 * `role="ANY"`: mọi vai trò đã đăng nhập (trang bật 2FA).
 * FR-37 (D6): trang quản trị mà tài khoản chưa bật 2FA (`twoFactorEnabled === false`) thì chuyển tới /tai-khoan/2fa.
 */
export function ProtectedPage({
  role = 'JOB_SEEKER',
  shell,
  children,
}: {
  role?: Role | Role[] | 'ANY';
  /** Khung riêng thay cho khung ứng dụng (trang thanh toán không có menu). */
  shell?: (content: ReactNode, user: PublicUser | null) => ReactNode;
  children: (session: AppSession) => ReactNode;
}) {
  const router = useRouter();
  const [session, setSession] = useState<AppSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace('/dang-nhap');
      return;
    }
    let cancelled = false;
    authApi
      .me(token)
      .then((user) => {
        if (cancelled) return;
        if (role !== 'ANY' && !(Array.isArray(role) ? role : [role]).includes(user.role)) {
          router.replace(homeFor(user.role));
          return;
        }
        if (role === 'ADMIN' && user.twoFactorEnabled === false) {
          router.replace('/tai-khoan/2fa');
          return;
        }
        setSession({ token, user });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          clearToken();
          router.replace('/dang-nhap');
        } else {
          setError(err instanceof ApiError ? err.message : 'Không kết nối được máy chủ. Vui lòng thử lại.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [router, role]);

  function logout() {
    clearToken();
    router.replace('/dang-nhap');
  }

  const content = (
    <>
      {error && <Alert tone="error">{error}</Alert>}
      {session ? (
        children(session)
      ) : (
        !error && (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-md" aria-label="Đang tải">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-40 w-full" />
          </div>
        )
      )}
    </>
  );
  if (shell) return <>{shell(content, session?.user ?? null)}</>;
  return (
    <AppShell user={session?.user ?? null} token={session?.token} onLogout={logout}>
      {content}
    </AppShell>
  );
}
