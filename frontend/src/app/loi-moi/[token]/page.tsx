import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Logo } from '@/components/ui/logo';
import { CandidateInvitePage } from '@/features/phong-van/candidate-invite-page';

/** Token nằm trong địa chỉ: không gửi địa chỉ này sang trang khác, không cho máy tìm kiếm lưu. */
export const metadata: Metadata = { title: 'Lời mời phỏng vấn', referrer: 'no-referrer', robots: { index: false } };

export default function Page() {
  return (
    <div className="flex min-h-screen w-full flex-col items-center gap-gutter-lg px-gutter-md py-gutter-lg sm:py-gutter-xl">
      <header className="flex w-full max-w-2xl items-center justify-between gap-gutter-md">
        <Logo />
        <span className="font-body text-body-sm text-on-surface-variant">Không cần đăng nhập</span>
      </header>
      <main className="w-full max-w-2xl">
        {/* Route động: useParams phải nằm trong Suspense khi bật cacheComponents. */}
        <Suspense>
          <CandidateInvitePage />
        </Suspense>
      </main>
    </div>
  );
}
