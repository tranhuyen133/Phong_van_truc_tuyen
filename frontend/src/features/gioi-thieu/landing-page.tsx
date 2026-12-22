import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Logo } from '@/components/ui/logo';
import { BUOC, DU_LIEU, HERO, HOI_DAP, HOI_PHI, MO_BAN_PRO, TINH_NANG } from './noi-dung';
import { NavCta } from './nav-cta';
import { Pricing } from './pricing';
import { RoomPreview } from './room-preview';
import { SiteFooter } from './site-footer';
import { LINK_PRIMARY_LG, LINK_SECONDARY_LG } from './styles';

const WRAP = 'mx-auto w-full max-w-6xl px-gutter-md md:px-page-margin';

/** `/` — Stitch #10 "Trang giới thiệu", nội dung viết lại cho người tìm việc (spec trang-gioi-thieu). Không gọi API. */
export function LandingPage({ moBanPro = MO_BAN_PRO }: { moBanPro?: boolean }) {
  const hoiDap = [{ q: HOI_PHI.q, a: moBanPro ? HOI_PHI.daBan : HOI_PHI.chuaBan }, ...HOI_DAP];
  return (
    <div className="flex min-h-full flex-col bg-surface">
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:absolute focus:left-gutter-md focus:top-gutter-md focus:z-20 focus:rounded-md focus:bg-surface-container focus:px-4 focus:py-2 focus:font-label focus:text-label-lg focus:text-on-surface"
      >
        Bỏ qua tới nội dung
      </a>

      <header className="sticky top-0 z-10 border-b border-outline bg-surface-container">
        <div className={`${WRAP} flex h-16 items-center justify-between gap-gutter-md`}>
          <Logo />
          <nav aria-label="Chính" className="hidden items-center gap-gutter-lg font-label text-label-lg text-on-surface-variant xl:flex">
            <a href="#tinh-nang" className="hover:text-on-surface">
              Tính năng
            </a>
            <a href="#cach-hoat-dong" className="hover:text-on-surface">
              Cách hoạt động
            </a>
            <a href="#bang-gia" className="hover:text-on-surface">
              Bảng giá
            </a>
            <a href="#hoi-dap" className="hover:text-on-surface">
              Câu hỏi thường gặp
            </a>
          </nav>
          <div className="flex items-center gap-gutter-sm">
            <NavCta />
          </div>
        </div>
      </header>

      <main id="noi-dung" className="flex-1 motion-safe:scroll-smooth">
        <section className="border-b border-outline">
          <div className={`${WRAP} grid items-center gap-gutter-xl py-section md:grid-cols-2 md:py-16`}>
            <div className="flex flex-col gap-gutter-md">
              <span>
                <Badge tone="accent">
                  <Icon name="school" className="text-label-lg" />
                  {HERO.badge}
                </Badge>
              </span>
              <h1 className="font-headline text-display-lg-mobile text-on-surface md:text-display-lg">
                {HERO.title}{' '}
                <span className="inline-block underline decoration-accent decoration-4 underline-offset-8">{HERO.titleNhan}</span>
              </h1>
              <p className="font-body text-body-lg text-on-surface-variant">{HERO.lead}</p>
              <div className="flex flex-col gap-gutter-sm sm:flex-row">
                <Link href="/dang-ky" className={LINK_PRIMARY_LG}>
                  <Icon name="play_arrow" className="text-title-md" />
                  Bắt đầu miễn phí
                </Link>
                <Link href="/dang-nhap" className={LINK_SECONDARY_LG}>
                  Đăng nhập
                </Link>
              </div>
              <dl className="grid grid-cols-3 gap-gutter-md border-t border-outline pt-gutter-md">
                {HERO.stats.map((s) => (
                  <div key={s.value} className="flex flex-col-reverse gap-1">
                    <dt className="font-body text-body-sm text-on-surface-variant">{s.label}</dt>
                    <dd className="font-headline text-title-md text-on-surface">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <RoomPreview />
          </div>
        </section>

        <section id="tinh-nang" aria-labelledby="luyen-tap" className="scroll-mt-20 border-b border-outline bg-accent-container">
          <div className={`${WRAP} flex flex-col gap-gutter-lg py-section md:py-16`}>
            <div className="flex flex-col gap-gutter-sm">
              <span>
                <Badge tone="accent">Dành cho người tìm việc</Badge>
              </span>
              <h2 id="luyen-tap" className="font-headline text-headline-lg text-on-surface">
                Luyện tập cùng AI, tự tin bước vào vòng phỏng vấn thật
              </h2>
            </div>
            <ul className="grid gap-gutter-md md:grid-cols-3">
              {TINH_NANG.map((f) => (
                <li key={f.title} className="flex flex-col gap-gutter-sm rounded-lg border border-outline bg-surface-container p-gutter-lg">
                  <span className="flex size-10 items-center justify-center rounded-md border border-outline-strong bg-accent-container text-on-accent-container">
                    <Icon name={f.icon} />
                  </span>
                  <h3 className="font-headline text-title-md text-on-surface">{f.title}</h3>
                  <p className="flex-1 font-body text-body-md text-on-surface-variant">{f.body}</p>
                  <p className="border-t border-outline pt-gutter-sm font-mono text-mono-sm text-on-surface-variant">{f.meta}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="cach-hoat-dong" aria-labelledby="cach-hoat-dong-tieu-de" className="scroll-mt-20 border-b border-outline">
          <div className={`${WRAP} flex flex-col gap-gutter-lg py-section md:py-16`}>
            <div className="flex flex-col gap-gutter-sm">
              <h2 id="cach-hoat-dong-tieu-de" className="font-headline text-headline-lg text-on-surface">
                Cách hoạt động trong 3 bước
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Không cần cài gì, chạy ngay trên trình duyệt. Một buổi khoảng 15–25 phút.
              </p>
            </div>
            <ol className="grid gap-gutter-md md:grid-cols-3">
              {BUOC.map((b, i) => (
                <li key={b.title} className="flex flex-col gap-gutter-sm rounded-lg border border-outline bg-surface-container p-gutter-lg">
                  <span className="flex items-center justify-between">
                    <Badge tone={i === 2 ? 'success' : i === 1 ? 'accent' : 'primary'}>
                      <Icon name={b.icon} className="text-label-lg" />
                      Bước {i + 1}
                    </Badge>
                  </span>
                  <h3 className="font-headline text-title-md text-on-surface">{b.title}</h3>
                  <p className="font-body text-body-md text-on-surface-variant">{b.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Pricing moBanPro={moBanPro} />

        <section aria-labelledby="du-lieu" className="border-b border-outline bg-surface-container-low">
          <div className={`${WRAP} grid gap-gutter-lg py-section md:grid-cols-[1fr_2fr] md:py-16`}>
            <div className="flex flex-col gap-gutter-sm">
              <h2 id="du-lieu" className="font-headline text-headline-lg text-on-surface">
                Dữ liệu của bạn
              </h2>
              <Link href="/chinh-sach-du-lieu" className="font-label text-label-lg text-primary-text">
                Đọc chính sách dữ liệu cá nhân
              </Link>
            </div>
            <ul className="grid gap-gutter-sm sm:grid-cols-2">
              {DU_LIEU.map((d) => (
                <li key={d} className="flex items-start gap-2 font-body text-body-md text-on-surface">
                  <Icon name="verified_user" className="text-title-md text-primary" />
                  {d}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="hoi-dap" aria-labelledby="hoi-dap-tieu-de" className="scroll-mt-20">
          <div className={`${WRAP} flex flex-col gap-gutter-lg py-section md:py-16`}>
            <h2 id="hoi-dap-tieu-de" className="font-headline text-headline-lg text-on-surface">
              Câu hỏi thường gặp
            </h2>
            <div className="flex flex-col divide-y divide-outline rounded-lg border border-outline bg-surface-container">
              {hoiDap.map((h) => (
                <details key={h.q} className="group px-gutter-lg py-gutter-md">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-gutter-md font-label text-label-lg text-on-surface">
                    {h.q}
                    <Icon name="expand_more" className="text-title-md text-on-surface-variant transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-gutter-sm font-body text-body-md text-on-surface-variant">{h.a}</p>
                </details>
              ))}
            </div>

            <div className="flex flex-col gap-gutter-md rounded-lg border border-primary bg-primary-container p-gutter-lg md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col gap-1">
                <p className="font-headline text-headline-md text-on-primary-container">Sẵn sàng cho buổi phỏng vấn tiếp theo?</p>
                <p className="font-body text-body-md text-on-primary-container">
                  Đăng ký bằng email, luyện ngay trên trình duyệt, không cần thẻ thanh toán.
                </p>
              </div>
              <div className="flex flex-col gap-gutter-sm sm:flex-row">
                <Link href="/dang-ky" className={LINK_PRIMARY_LG}>
                  Bắt đầu miễn phí
                </Link>
                <Link href="/dang-nhap" className={LINK_SECONDARY_LG}>
                  Đăng nhập
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
