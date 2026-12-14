'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Logo } from '@/components/ui/logo';
import { StatusCard } from '@/features/tai-khoan/status-card';

/** Link "Về trang chủ" có dáng nút (màn 47, khối 404). */
function HomeLink({ variant }: { variant: 'primary' | 'secondary' }) {
  const look =
    variant === 'primary'
      ? 'bg-primary text-on-primary hover:bg-primary-text'
      : 'border border-outline bg-surface-container text-on-surface hover:bg-surface-container-low';
  return (
    <Link
      href="/"
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-md px-6 font-label text-label-lg ${look}`}
    >
      <Icon name="home" className="text-title-md" />
      Về trang chủ
    </Link>
  );
}

/** Khung chung: logo ở trên, một thẻ ở giữa (giống các màn một thẻ của tài khoản). */
function SystemStateLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-gutter-xl px-gutter-md py-gutter-xl sm:px-gutter-lg">
      <header className="flex w-full max-w-md items-center">
        <Logo />
      </header>
      <main className="w-full max-w-md">{children}</main>
    </div>
  );
}

/** Màn 47, khối "1. Lỗi 404" (specs/trang-loi). */
export function NotFoundView() {
  return (
    <SystemStateLayout>
      <StatusCard
        icon="search_off"
        tone="primary"
        badge={{ tone: 'neutral', text: '404' }}
        title="Không tìm thấy trang"
        footer={<HomeLink variant="primary" />}
      >
        <p>Đường dẫn bạn vừa mở không tồn tại hoặc đã được di chuyển sang vị trí khác.</p>
      </StatusCard>
    </SystemStateLayout>
  );
}

/**
 * Trang lỗi chung cho `app/error.tsx` (Next 16.5: props `{ error, retry }`).
 * Không hiện message gốc (lỗi từ Client Component còn nguyên message, có thể chứa dữ liệu nhạy cảm);
 * chỉ hiện `digest` để đối chiếu log máy chủ.
 */
export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    typeof error === 'object' && error !== null && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : null;
  return (
    <SystemStateLayout>
      <StatusCard
        icon="error"
        tone="error"
        title="Đã có lỗi xảy ra"
        footer={
          <>
            <Button size="lg" onClick={() => retry()}>
              Thử lại
            </Button>
            <HomeLink variant="secondary" />
          </>
        }
      >
        <p>Trang này gặp sự cố ngoài dự kiến. Bạn thử lại, hoặc quay về trang chủ rồi mở lại sau ít phút.</p>
        {digest && <p className="font-mono text-mono-sm text-on-surface-variant">Mã lỗi: {digest}</p>}
      </StatusCard>
    </SystemStateLayout>
  );
}
