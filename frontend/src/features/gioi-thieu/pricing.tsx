import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { GOI } from './noi-dung';
import { LINK_PRIMARY_LG } from './styles';

/** Mục "Bảng giá" của trang giới thiệu: hai gói, số liệu tĩnh. Chưa mở bán thì không nêu giá Pro. */
export function Pricing({ moBanPro }: { moBanPro: boolean }) {
  return (
    <section id="bang-gia" aria-labelledby="bang-gia-tieu-de" className="scroll-mt-20 border-b border-outline">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg px-gutter-md py-section md:px-page-margin md:py-16">
        <div className="flex flex-col gap-gutter-sm">
          <h2 id="bang-gia-tieu-de" className="font-headline text-headline-lg text-on-surface">
            Bảng giá
          </h2>
          <p className="font-body text-body-md text-on-surface-variant">Luyện miễn phí mỗi ngày, không cần thẻ thanh toán.</p>
        </div>
        <div className="grid gap-gutter-md md:grid-cols-2">
          <div className="flex flex-col gap-gutter-md rounded-lg border border-primary bg-surface-container p-gutter-lg">
            <h3 className="font-headline text-title-md text-on-surface">{GOI.free.name}</h3>
            <p className="font-headline text-headline-md text-on-surface">{GOI.free.price}</p>
            <Features items={GOI.free.features} />
            <Link href="/dang-ky" className={`${LINK_PRIMARY_LG} mt-auto`}>
              Bắt đầu miễn phí
            </Link>
          </div>
          <div className="flex flex-col gap-gutter-md rounded-lg border border-outline bg-surface-container p-gutter-lg">
            <h3 className="font-headline text-title-md text-on-surface">{GOI.pro.name}</h3>
            {moBanPro ? (
              <p className="flex items-baseline gap-2">
                <span className="font-headline text-headline-md text-on-surface">{GOI.pro.price}</span>
                <span className="font-body text-body-sm text-on-surface-variant">{GOI.pro.period}</span>
              </p>
            ) : (
              <span>
                <Badge tone="accent">Sắp mở bán</Badge>
              </span>
            )}
            <Features items={GOI.pro.features} />
            {moBanPro && (
              <p className="mt-auto font-body text-body-sm text-on-surface-variant">
                Đăng ký miễn phí trước, rồi mua ở trang Gói. Chuyển khoản bằng mã QR qua payOS.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Features({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2 font-body text-body-md text-on-surface">
      {items.map((i) => (
        <li key={i} className="flex items-start gap-2">
          <Icon name="check_circle" className="text-title-md text-success" />
          <span>{i}</span>
        </li>
      ))}
    </ul>
  );
}
