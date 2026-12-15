import Link from 'next/link';
import { Card } from '@/components/ui/card';
import type { AdminOrdersReport } from '@/lib/api';
import { vnd } from '../goi/format';
import { monthLabel } from './thang';

const LINK = 'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-label text-label-lg';

/** Thẻ "Doanh thu" ở /quan-tri, cạnh chi phí AI (spec quan-tri-don). Không quy đổi tỷ giá: doanh thu VND, chi phí USD. */
export function RevenueCard({ data }: { data: AdminOrdersReport }) {
  const title = `Doanh thu ${monthLabel(data.month).toLowerCase()}`;
  return (
    <Card aria-label={title} className="flex flex-col gap-gutter-md p-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-title text-title-md text-on-surface">{title}</h2>
        <Link href={`/quan-tri/thanh-toan?thang=${data.month}`} className={`${LINK} border border-outline-strong text-on-surface`}>
          Xem đơn
        </Link>
      </div>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-headline text-headline-md text-on-surface">{vnd(data.revenueVnd)}</span>
        <span className="font-body text-body-md text-on-surface-variant">{data.paidCount} đơn đã thanh toán</span>
      </p>
      <p className="font-body text-body-sm text-on-surface-variant">Tính theo ngày trả, giờ Việt Nam.</p>
    </Card>
  );
}
