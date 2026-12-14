import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Logo } from '@/components/ui/logo';
import { TEN_SAN_PHAM } from '@/lib/ten-san-pham';

/**
 * Khung 2 cột của Đăng nhập, Đăng ký (Stitch: grid 12 cột, mỗi bên 6).
 * Dưới 1024px ẩn cột giới thiệu, chỉ giữ logo trên form (spec D30).
 * Câu chữ cột trái là bản nháp theo hướng luyện phỏng vấn với AI (spec D9, Q1).
 */
export function AuthSplitLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full items-center justify-center px-gutter-md py-gutter-xl sm:px-gutter-lg">
      <main className="grid w-full max-w-5xl overflow-hidden rounded-lg border border-outline bg-surface-container lg:grid-cols-12">
        <section
          aria-label={`Giới thiệu ${TEN_SAN_PHAM}`}
          className="hidden flex-col justify-between gap-gutter-lg border-r border-outline bg-surface-container-low p-gutter-xl lg:col-span-6 lg:flex"
        >
          <div className="flex items-center justify-between gap-gutter-md">
            <Logo />
            <Badge tone="accent">Phỏng vấn không áp lực</Badge>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <h1 className="text-balance font-headline text-headline-lg text-on-surface">
              Luyện phỏng vấn với AI như đang ngồi trước{' '}
              <span className="relative inline-block pb-1">
                <span className="relative z-10">nhà tuyển dụng thật</span>
                <svg
                  className="pointer-events-none absolute -bottom-0.5 left-0 z-0 h-2.5 w-full text-accent"
                  viewBox="0 0 180 12"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M3 8.5C48 4.5 120 3.5 177 7.5" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" fill="none" />
                </svg>
              </span>
              .
            </h1>
            <p className="text-pretty font-body text-body-md text-on-surface-variant">
              AI đặt câu hỏi, hỏi tiếp dựa trên câu trả lời của bạn và nhận xét có lý do theo thang 1–4 sau mỗi buổi.
            </p>
          </div>
          <PreviewChat />
        </section>
        <div className="flex flex-col justify-center gap-gutter-lg p-gutter-lg sm:p-gutter-xl lg:col-span-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

/** Minh họa một đoạn hỏi đáp, thay khung code cộng tác của Stitch (hướng doanh nghiệp cũ). */
function PreviewChat() {
  return (
    <figure aria-hidden="true" className="flex flex-col gap-3 rounded-lg border border-outline-strong bg-surface-container p-gutter-md">
      <div className="flex items-center justify-between">
        <span className="font-label text-label-sm text-on-surface-variant">Backend · Fresher</span>
        <Badge tone="primary">Câu 2/5</Badge>
      </div>
      <p className="max-w-[85%] rounded-md bg-surface-container-low px-3 py-2 font-body text-body-sm text-on-surface">
        Bạn sẽ thiết kế API phân trang cho danh sách đơn hàng thế nào?
      </p>
      <p className="ml-auto max-w-[85%] rounded-md bg-primary px-3 py-2 font-body text-body-sm text-on-primary">
        Mình dùng cursor theo id để tránh trùng dữ liệu khi có đơn mới…
      </p>
      <p className="max-w-[85%] rounded-md border border-accent bg-accent-container px-3 py-2 font-body text-body-sm text-on-accent-container">
        Hỏi tiếp: nếu người dùng muốn nhảy tới trang 50 thì sao?
      </p>
    </figure>
  );
}
