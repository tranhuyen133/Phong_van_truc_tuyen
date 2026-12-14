import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { TEN_SAN_PHAM } from '@/lib/ten-san-pham';
import { CAP_NHAT_CHINH_SACH, CHINH_SACH, LIEN_HE_EMAIL } from './noi-dung';
import { SiteFooter } from './site-footer';

/** `/chinh-sach-du-lieu` — thông báo xử lý dữ liệu cá nhân (Nghị định 13). Nội dung ở noi-dung.ts; người dùng đọc lại trước khi ra mắt. */
export function PrivacyPage() {
  return (
    <div className="flex min-h-full flex-col bg-surface">
      <header className="border-b border-outline bg-surface-container">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-gutter-md">
          <Logo />
          <Link href="/" className="font-label text-label-lg text-primary-text">
            Về trang giới thiệu
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-gutter-lg px-gutter-md py-section">
        <div className="flex flex-col gap-gutter-sm">
          <h1 className="font-headline text-display-lg-mobile text-on-surface md:text-display-lg">Chính sách dữ liệu cá nhân</h1>
          <p className="font-body text-body-sm text-on-surface-variant">Cập nhật lần cuối: {CAP_NHAT_CHINH_SACH}</p>
          <p className="font-body text-body-md text-on-surface">
            {TEN_SAN_PHAM} là dịch vụ giúp người tìm việc luyện phỏng vấn với AI. Trang này cho biết chúng tôi xử lý dữ liệu cá nhân của bạn thế nào,
            theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân.
          </p>
        </div>
        {CHINH_SACH.map((s) => (
          <section key={s.id} aria-labelledby={s.id} className="flex flex-col gap-gutter-sm">
            <h2 id={s.id} className="font-headline text-headline-md text-on-surface">
              {s.title}
            </h2>
            <ul className="flex list-disc flex-col gap-2 pl-5 font-body text-body-md text-on-surface">
              {s.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </section>
        ))}
        <section aria-labelledby="lien-he" className="flex flex-col gap-gutter-sm">
          <h2 id="lien-he" className="font-headline text-headline-md text-on-surface">
            Liên hệ
          </h2>
          <p className="font-body text-body-md text-on-surface">
            Câu hỏi hoặc yêu cầu về dữ liệu cá nhân:{' '}
            {LIEN_HE_EMAIL ? (
              <a href={`mailto:${LIEN_HE_EMAIL}`} className="text-primary-text underline">
                {LIEN_HE_EMAIL}
              </a>
            ) : (
              'email liên hệ đang cập nhật.'
            )}
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
