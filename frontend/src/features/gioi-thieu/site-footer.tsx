import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { TEN_SAN_PHAM } from '@/lib/ten-san-pham';
import { LIEN_HE_EMAIL, NAM_BAN_QUYEN } from './noi-dung';

export function SiteFooter() {
  return (
    <footer className="border-t border-outline bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-md px-gutter-md py-gutter-lg sm:flex-row sm:items-center sm:justify-between md:px-page-margin">
        <div className="flex items-center gap-gutter-sm">
          <Logo compact />
          <span className="font-body text-body-sm text-on-surface-variant">
            © {NAM_BAN_QUYEN} {TEN_SAN_PHAM}.
          </span>
        </div>
        <div className="flex flex-wrap gap-x-gutter-lg gap-y-2 font-label text-label-lg text-on-surface">
          <Link href="/chinh-sach-du-lieu" className="hover:text-primary-text">
            Chính sách dữ liệu cá nhân
          </Link>
          {LIEN_HE_EMAIL ? (
            <a href={`mailto:${LIEN_HE_EMAIL}`} className="hover:text-primary-text">
              Liên hệ
            </a>
          ) : (
            <span className="text-on-surface-variant">Liên hệ: đang cập nhật</span>
          )}
        </div>
      </div>
    </footer>
  );
}
