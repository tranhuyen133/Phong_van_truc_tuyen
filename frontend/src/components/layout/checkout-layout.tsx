import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';
import { Logo } from '@/components/ui/logo';

/** Khung trang thanh toán (Stitch #22, #23): chỉ có thanh trên, không menu, để người mua không bị phân tâm. */
export function CheckoutLayout({ left, right, center = false, children }: { left?: ReactNode; right?: ReactNode; center?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col">
      <header className="flex h-14 items-center justify-between gap-gutter-md border-b border-outline bg-surface-container px-gutter-md md:h-16 md:px-gutter-xl">
        <div className="flex items-center gap-gutter-md">
          {left}
          {left && <span aria-hidden="true" className="hidden h-5 border-l border-outline sm:block" />}
          <div className={cn(left ? 'hidden sm:block' : undefined)}>
            <Logo href="/trang-chu" />
          </div>
        </div>
        {right}
      </header>
      <main className={cn('flex flex-1 flex-col px-gutter-md py-gutter-lg md:px-gutter-xl md:py-gutter-xl', center && 'justify-center')}>{children}</main>
    </div>
  );
}
