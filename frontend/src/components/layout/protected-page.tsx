'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, authApi, type PublicUser } from '@/lib/api';
import { clearToken, getToken } from '@/lib/session';
import { AppShell } from './app-shell';

export interface AppSession {
  token: string;
  user: PublicUser;
}

/**
 * Trang cần đăng nhập: không có token hoặc token hết hạn (401) thì về /dang-nhap;
 * có rồi thì bọc nội dung trong khung ứng dụng.
 */
export function ProtectedPage({ children }: { children: (session: AppSession) => ReactNode }) {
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
        if (!cancelled) setSession({ token, user });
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
  }, [router]);

  function logout() {
    clearToken();
    router.replace('/dang-nhap');
  }

  return (
    <AppShell user={session?.user ?? null} onLogout={logout}>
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
    </AppShell>
  );
}
