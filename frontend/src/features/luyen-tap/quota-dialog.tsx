'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ApiError, billingApi, practiceApi, type Quota } from '@/lib/api';

/** Gói của người dùng lúc hết lượt: `null` = không biết (gọi /billing/me lỗi). */
export type QuotaPlan = 'free' | 'pro' | null;

export interface QuotaOut {
  title: string;
  /** Câu server trả về kèm 429 (dùng khi không lấy lại được hạn mức). */
  serverMessage: string;
  plan: QuotaPlan;
  /** Số buổi mỗi ngày của gói Pro; `null` = không lấy được bảng gói, hộp thoại không ghi con số. */
  proLimit: number | null;
}

/**
 * FR-44 (màn 47, khối 6): tạo buổi bị 429 → gọi lại hạn mức và gói để dựng hộp "Hết lượt hôm nay".
 * Trả về cả hạn mức mới (nếu lấy được) để trang cập nhật dòng "Còn x/y buổi".
 */
export async function loadQuotaOut(token: string, err: ApiError): Promise<{ out: QuotaOut; quota: Quota | null }> {
  const [q, me, plans] = await Promise.allSettled([practiceApi.quota(token), billingApi.me(token), billingApi.plans()]);
  const quota = q.status === 'fulfilled' ? q.value : null;
  let plan: QuotaPlan = null;
  if (me.status === 'fulfilled') {
    const until = me.value.proUntil ? Date.parse(me.value.proUntil) : NaN;
    plan = until > Date.now() ? 'pro' : 'free';
  }
  return {
    quota,
    out: {
      title: quota ? `Bạn đã dùng hết ${quota.limit} buổi hôm nay` : 'Hết lượt hôm nay',
      serverMessage: err.messages.join('. '),
      plan: quota ? plan : null,
      proLimit: plans.status === 'fulfilled' ? (plans.value.plans.find((p) => p.code === 'PRO_30')?.dailyLimit ?? null) : null,
    },
  };
}

const LINK =
  'inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 font-label text-label-lg text-on-primary hover:bg-primary-text';

export function QuotaDialog({ out, onClose }: { out: QuotaOut | null; onClose: () => void }) {
  const free = out?.plan === 'free';
  return (
    <Dialog
      open={out !== null}
      title={out?.title ?? ''}
      icon="workspace_premium"
      onClose={onClose}
      actions={
        free ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Để sau
            </Button>
            <Link href="/goi" className={LINK}>
              Xem gói Pro
            </Link>
          </>
        ) : (
          <Button onClick={onClose}>Đóng</Button>
        )
      }
    >
      {out?.plan === 'free' && (
        <p>
          Nâng cấp Pro để luyện {out.proLimit === null ? 'nhiều buổi hơn' : `tới ${out.proLimit} buổi`} mỗi ngày. Hoặc quay lại sau 0 giờ (giờ Việt
          Nam).
        </p>
      )}
      {out?.plan === 'pro' && <p>Lượt mới mở lúc 0 giờ (giờ Việt Nam). Bạn quay lại sau nhé.</p>}
      {out && out.plan === null && <p>{out.serverMessage}</p>}
    </Dialog>
  );
}
