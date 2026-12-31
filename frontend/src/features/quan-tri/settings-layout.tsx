import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';
import { Icon } from '@/components/ui/icon';

const BASE = '/quan-tri/cai-dat';
const LOG = '/quan-tri/nhat-ky';
const ITEMS = [
  { href: BASE, label: 'Tổ chức', icon: 'domain' },
  { href: `${BASE}/thanh-vien`, label: 'Thành viên', icon: 'group' },
  { href: `${BASE}/mau-scorecard`, label: 'Mẫu scorecard', icon: 'fact_check' },
  { href: `${BASE}#luu-tru`, label: 'Lưu trữ dữ liệu', icon: 'database' },
  { href: `${BASE}#tich-hop`, label: 'Tích hợp', icon: 'extension' },
  { href: LOG, label: 'Nhật ký thao tác', icon: 'history' },
];

type Current = '' | '/thanh-vien' | '/mau-scorecard' | '/nhat-ky';

/** Khung chung của Cài đặt: tiêu đề, nút, menu con. Điện thoại: menu con là một hàng cuộn ngang trong khung của nó. */
export function SettingsLayout({
  current,
  title,
  description,
  menu = true,
  actions,
  children,
}: {
  current: Current;
  title: string;
  description: string;
  /** false: trang cần nhiều chỗ thì bỏ menu con, quay lại bằng đường dẫn phía trên (màn 43). */
  menu?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const here = current === '/nhat-ky' ? LOG : `${BASE}${current}`;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          {current !== '' && (
            <nav aria-label="Đường dẫn" className="flex items-center gap-1 font-label text-label-sm text-on-surface-variant">
              <Link href={BASE} className="hover:underline">
                Cài đặt
              </Link>
              <span aria-hidden="true">›</span>
              <span className="text-primary-text">{ITEMS.find((i) => i.href === here)?.label}</span>
            </nav>
          )}
          <h1 className="font-headline text-headline-lg text-on-surface">{title}</h1>
          <p className="font-body text-body-md text-on-surface-variant">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-gutter-sm">{actions}</div>}
      </header>
      <div className="flex min-w-0 flex-col gap-gutter-lg lg:flex-row lg:items-start">
        {menu && (
          <nav
            aria-label="Mục cài đặt"
            className="flex shrink-0 gap-1 overflow-x-auto rounded-lg border border-outline bg-surface-container p-2 lg:w-56 lg:flex-col"
          >
            {ITEMS.map((i) => {
              const active = i.href === here;
              return (
                <Link
                  key={i.href}
                  href={i.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 whitespace-nowrap rounded-md px-3 py-2 font-label text-label-lg',
                    active ? 'bg-primary-container text-on-primary-container' : 'text-on-surface hover:bg-surface-container-low',
                  )}
                >
                  <Icon name={i.icon} className="text-title-md" />
                  {i.label}
                </Link>
              );
            })}
          </nav>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-gutter-lg">{children}</div>
      </div>
    </div>
  );
}
