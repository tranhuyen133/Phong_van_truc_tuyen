'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';
import { Icon } from '@/components/ui/icon';
import { Logo } from '@/components/ui/logo';
import type { Role } from '@/lib/api';
import { homeFor } from '@/lib/session';
import { WeeklyGoal } from '@/features/tien-bo/weekly-goal';
import { NotificationBell } from '@/features/thong-bao/notification-bell';

interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Nhãn ngắn cho thanh dưới trên mobile. */
  short: string;
  /** Trang chưa làm: hiện nhưng khóa (spec Q4). */
  ready: boolean;
  /** false: không đặt ở thanh dưới điện thoại (tối đa 5 mục cho khổ 390px; FR-38 thêm CV nên Gói rời thanh dưới). */
  quick?: boolean;
}

/** Menu người tìm việc (he-thong-thiet-ke 5.4, spec D22). */
const NAV: NavItem[] = [
  { href: '/trang-chu', label: 'Trang chủ', short: 'Trang chủ', icon: 'home', ready: true },
  { href: '/luyen-tap', label: 'Luyện phỏng vấn', short: 'Luyện tập', icon: 'record_voice_over', ready: true },
  { href: '/cv', label: 'CV của tôi', short: 'CV', icon: 'description', ready: true },
  { href: '/tien-bo', label: 'Tiến bộ', short: 'Tiến bộ', icon: 'trending_up', ready: true },
  { href: '/goi', label: 'Gói dịch vụ', short: 'Gói', icon: 'workspace_premium', ready: true, quick: false },
  { href: '/tai-khoan', label: 'Tài khoản', short: 'Tài khoản', icon: 'person', ready: true },
];

/** Menu quản trị (spec quan-tri-chi-phi): không có các mục luyện tập. */
const NAV_ADMIN: NavItem[] = [
  { href: '/quan-tri', label: 'Quản trị', short: 'Quản trị', icon: 'monitoring', ready: true },
  { href: '/quan-tri/thanh-toan', label: 'Thanh toán', short: 'Thanh toán', icon: 'payments', ready: true },
  { href: '/quan-tri/cau-hinh', label: 'Cấu hình', short: 'Cấu hình', icon: 'tune', ready: true },
  // FR-45: chỉ ở thanh bên; trên điện thoại vào từ trang "Cấu hình vị trí" (thanh dưới đã đủ 5 mục).
  { href: '/quan-tri/de', label: 'Đề vòng code', short: 'Đề', icon: 'code', ready: true, quick: false },
  // Spec cai-dat-phong-van: trên điện thoại vào từ trang Quản trị.
  { href: '/quan-tri/cai-dat', label: 'Cài đặt', short: 'Cài đặt', icon: 'settings', ready: true, quick: false },
  { href: '/quan-tri/nhat-ky', label: 'Nhật ký', short: 'Nhật ký', icon: 'history', ready: true },
  { href: '/tai-khoan', label: 'Tài khoản', short: 'Tài khoản', icon: 'person', ready: true },
];

/** Menu phỏng vấn viên (spec khong-gian-phong-van-vien); mục chưa làm thì khóa. */
const NAV_INTERVIEWER: NavItem[] = [
  { href: '/phong-van', label: 'Bảng điều khiển', short: 'Tổng quan', icon: 'dashboard', ready: false },
  { href: '/phong-van/lich', label: 'Lịch phỏng vấn', short: 'Lịch', icon: 'calendar_month', ready: true },
  { href: '/phong-van/ung-vien', label: 'Ứng viên', short: 'Ứng viên', icon: 'group', ready: true },
  { href: '/phong-van/cau-hoi', label: 'Ngân hàng câu hỏi', short: 'Câu hỏi', icon: 'quiz', ready: true },
  { href: '/phong-van/bao-cao', label: 'Báo cáo', short: 'Báo cáo', icon: 'bar_chart', ready: false, quick: false },
  { href: '/tai-khoan', label: 'Tài khoản', short: 'Tài khoản', icon: 'person', ready: true },
];

/** Trang hiện tại thuộc mục khi đúng trang hoặc trang con (/luyen-tap/abc thuộc Luyện phỏng vấn). */
function matches(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Mục đang sáng: mục khớp dài nhất, để /quan-tri/thanh-toan chỉ sáng "Thanh toán", không sáng cả "Quản trị". */
function activeHref(pathname: string, items: NavItem[]): string | undefined {
  return items
    .filter((i) => matches(pathname, i.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export interface AppShellUser {
  name: string;
  email: string;
  /** Không có (đang tải) thì hiện menu người tìm việc. */
  role?: Role;
}

/**
 * Khung ứng dụng: thanh bên trên desktop; dưới 768px thay bằng thanh trên 56px + thanh dưới cố định (L10, spec D31).
 * Mục đang chọn: nền vàng, viền đậm (L3).
 */
export function AppShell({
  user,
  token,
  onLogout,
  children,
}: {
  user: AppShellUser | null;
  /** Có token thì người tìm việc và phỏng vấn viên thấy chuông thông báo (FR-43). */
  token?: string;
  onLogout: () => void;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const initial = user?.name.trim().charAt(0).toUpperCase() ?? '';
  const role = user?.role ?? 'JOB_SEEKER';
  const nav = role === 'ADMIN' ? NAV_ADMIN : role === 'INTERVIEWER' ? NAV_INTERVIEWER : NAV;
  const home = homeFor(role);
  const current = activeHref(pathname, nav);

  return (
    <div className="flex min-h-screen w-full">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-outline bg-surface-container md:flex">
        <div>
          <div className="flex h-16 items-center border-b border-outline px-gutter-lg">
            <Logo href={home} />
          </div>
          <nav aria-label="Điều hướng chính" className="flex flex-col gap-1 p-gutter-md">
            {nav.map((item) => (
              <NavLink key={item.href} item={item} active={item.href === current} />
            ))}
          </nav>
        </div>
        <div className="flex flex-col gap-gutter-md border-t border-outline p-gutter-md">
          {token && user && role === 'JOB_SEEKER' && <WeeklyGoal token={token} />}
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 font-label text-label-lg text-on-surface-variant hover:bg-surface-container-low"
          >
            <Icon name="logout" className="text-title-md" />
            Đăng xuất
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-gutter-md border-b border-outline bg-surface px-gutter-md md:h-16 md:justify-end md:px-gutter-xl">
          <div className="md:hidden">
            <Logo href={home} compact />
          </div>
          {user && (
            <div className="flex items-center gap-3">
              {token && role !== 'ADMIN' && <NotificationBell token={token} />}
              <div className="hidden text-right sm:block">
                <p className="font-label text-label-lg text-on-surface">{user.name}</p>
                <p className="font-body text-body-sm text-on-surface-variant">{user.email}</p>
              </div>
              <span
                aria-hidden="true"
                className="flex size-9 items-center justify-center rounded-full border border-outline-strong bg-accent-container font-label text-label-lg text-on-accent-container"
              >
                {initial}
              </span>
            </div>
          )}
        </header>
        <main className="flex-1 px-gutter-md pt-gutter-lg pb-24 md:px-gutter-xl md:pb-gutter-xl">{children}</main>
      </div>

      <nav
        aria-label="Điều hướng nhanh"
        className={cn(
          // Mọi vai trò hiện có 5 mục ở thanh dưới (quản trị thêm "Cấu hình" từ FR-21).
          'fixed inset-x-0 bottom-0 z-10 grid h-16 grid-cols-5 border-t border-outline bg-surface-container md:hidden',
        )}
      >
        {nav.filter((item) => item.quick !== false).map((item) => (
          <MobileNavLink key={item.href} item={item} active={item.href === current} />
        ))}
      </nav>
    </div>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const base = 'flex items-center gap-3 rounded-md border px-3 py-2 font-label text-label-lg';
  if (!item.ready) {
    return (
      <span
        aria-disabled="true"
        title="Sắp có"
        className={cn(base, 'cursor-not-allowed border-transparent text-on-surface-variant opacity-60')}
      >
        <Icon name={item.icon} className="text-title-md" />
        <span className="flex-1 whitespace-nowrap">{item.label}</span>
        <Icon name="lock" className="text-title-md" />
        <span className="sr-only">(sắp có)</span>
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        base,
        active
          ? 'border-outline-strong bg-accent text-on-accent'
          : 'border-transparent text-on-surface hover:bg-primary-container',
      )}
    >
      <Icon name={item.icon} className="text-title-md" />
      {item.label}
    </Link>
  );
}

function MobileNavLink({ item, active }: { item: NavItem; active: boolean }) {
  const content = (
    <>
      <Icon name={item.icon} filled={active} className="text-headline-md" />
      <span className="whitespace-nowrap font-label text-label-sm">{item.short}</span>
    </>
  );
  const base = 'flex flex-col items-center justify-center gap-1';
  if (!item.ready) {
    return (
      <span aria-disabled="true" className={cn(base, 'text-on-surface-variant opacity-50')}>
        {content}
      </span>
    );
  }
  return (
    <Link href={item.href} aria-current={active ? 'page' : undefined} className={cn(base, active ? 'text-primary-text' : 'text-on-surface-variant')}>
      {content}
    </Link>
  );
}
