import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/ui/logo';

/** Khung các màn một thẻ: logo + "Quay lại đăng nhập" ở trên, một thẻ ở giữa (spec D7). */
export function AuthStatusLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-gutter-xl px-gutter-md py-gutter-xl sm:px-gutter-lg">
      <header className="flex w-full max-w-md items-center justify-between gap-gutter-md">
        <Logo />
        <Link href="/dang-nhap" className="whitespace-nowrap font-label text-label-sm text-primary-text hover:underline">
          Quay lại đăng nhập
        </Link>
      </header>
      <main className="w-full max-w-md">{children}</main>
    </div>
  );
}
