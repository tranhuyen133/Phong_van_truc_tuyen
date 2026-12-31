'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { billingApi, practiceApi, type BillingMe, type Plan, type PlansResponse, type Quota } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { vnd, vnDate } from './format';

/** /goi — spec goi-tra-phi: so sánh gói, gói đang dùng; mua ở /goi/thanh-toan (Stitch #21, specs/trang-thanh-toan). */
export function PlansPage() {
  return <ProtectedPage>{(s) => <View session={s} />}</ProtectedPage>;
}

function View({ session }: { session: AppSession }) {
  const [data, setData] = useState<{ plans: PlansResponse; me: BillingMe } | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Số buổi còn lại hôm nay (Stitch #21): phần phụ, lỗi thì ẩn. */
  const [quota, setQuota] = useState<Quota | null>(null);

  useEffect(() => {
    let cancelled = false;
    practiceApi
      .quota(session.token)
      .then((q) => !cancelled && setQuota(q))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [session.token]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([billingApi.plans(), billingApi.me(session.token)])
      .then(([plans, me]) => !cancelled && setData({ plans, me }))
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [session.token]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">Gói dịch vụ cho người tìm việc</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Luyện phỏng vấn, chấm CV và tạo thư xin việc miễn phí mỗi ngày, hoặc nâng cấp Pro để có nhiều lượt hơn.
        </p>
        {quota && (
          <p className="mt-2 inline-flex w-fit items-center gap-2 rounded-md border border-accent bg-accent-container px-3 py-1 font-label text-label-lg text-on-accent-container">
            <Icon name="event_available" className="text-title-md" />
            {`Bạn còn ${quota.remaining}/${quota.limit} buổi hôm nay`}
          </p>
        )}
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!data ? (
        !error && (
          <div className="grid gap-gutter-lg md:grid-cols-2">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        )
      ) : (
        <>
          {!data.plans.purchasable && <Alert tone="info">Chưa mở bán gói Pro. Bạn vẫn luyện được với gói miễn phí.</Alert>}
          <div className="grid gap-gutter-lg md:grid-cols-2">
            {data.plans.plans.map((plan) => (
              <PlanCard key={plan.code} plan={plan} me={data.me} purchasable={data.plans.purchasable} />
            ))}
          </div>
          <Comparison plans={data.plans.plans} />
          <Faq />
        </>
      )}
    </div>
  );
}

const INTRO = {
  free: 'Phù hợp để làm quen với phỏng vấn AI và kiểm tra nhanh CV.',
  paid: 'Dành cho người đang tích cực ứng tuyển và muốn luyện sâu mỗi ngày.',
};

function PlanCard({ plan, me, purchasable }: { plan: Plan; me: BillingMe; purchasable: boolean }) {
  const current = me.plan === plan.code;
  const paid = plan.priceVnd > 0;
  const titleId = `goi-${plan.code}`;
  const cta = current ? `Gia hạn thêm ${plan.days} ngày` : 'Nâng cấp Pro';
  return (
    <section
      aria-labelledby={titleId}
      className={cn('flex flex-col gap-gutter-md rounded-lg bg-surface-container p-gutter-lg', paid ? 'border-2 border-primary' : 'border border-outline')}
    >
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="font-headline text-headline-md text-on-surface">
            {plan.name}
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">{paid ? INTRO.paid : INTRO.free}</p>
        </div>
        {paid && (current ? <Badge tone="primary">Đang dùng</Badge> : <Badge tone="accent">Phổ biến</Badge>)}
      </div>
      <p className="flex items-baseline gap-2 border-b border-outline pb-gutter-md">
        <span className="font-display text-display-lg text-on-surface">{vnd(plan.priceVnd)}</span>
        {paid && <span className="font-body text-body-md text-on-surface-variant">/ {plan.days} ngày</span>}
      </p>
      <ul className="flex flex-1 flex-col gap-gutter-sm font-body text-body-md text-on-surface">
        <Feature>{`${plan.dailyLimit} buổi mỗi ngày: hỏi đáp và vòng code`}</Feature>
        <Feature>{`${plan.cvAiDaily} lượt chấm CV hoặc tạo thư xin việc mỗi ngày`}</Feature>
        <Feature>{`${plan.cvRewriteDaily} lượt viết lại đoạn thư mỗi ngày`}</Feature>
        <Feature>Nhận xét thang 1–4 có lý do, theo dõi tiến bộ</Feature>
        {paid && <Feature>Không tự gia hạn, không trừ tiền định kỳ</Feature>}
      </ul>
      {paid && current && me.proUntil && <p className="font-label text-label-lg text-primary-text">Pro đến {vnDate(me.proUntil)}</p>}
      {paid &&
        (purchasable ? (
          <Link
            href="/goi/thanh-toan"
            className="inline-flex h-11 w-full items-center justify-center rounded-md bg-primary px-6 font-label text-label-lg text-on-primary hover:bg-primary-text"
          >
            {cta}
          </Link>
        ) : (
          <Button size="lg" fullWidth disabled>
            {cta}
          </Button>
        ))}
      {paid && current && <p className="font-body text-body-sm text-on-surface-variant">Số ngày mua thêm được cộng vào hạn hiện tại.</p>}
      {!paid && current && (
        <p className="flex h-11 items-center justify-center rounded-md border border-outline bg-surface-container-low font-label text-label-lg text-on-surface-variant">
          Đang dùng
        </p>
      )}
    </section>
  );
}

function Feature({ children }: { children: string }) {
  return (
    <li className="flex items-start gap-2">
      <Icon name="check_circle" className="text-title-md text-success" />
      <span>{children}</span>
    </li>
  );
}

function Yes() {
  return (
    <>
      <Icon name="check" className="text-title-md text-success" />
      <span className="sr-only">Có</span>
    </>
  );
}

/** Bảng so sánh chi tiết (Stitch #21), số liệu lấy từ bảng `plans`. */
function Comparison({ plans }: { plans: Plan[] }) {
  const free = plans.find((p) => p.priceVnd === 0);
  const pro = plans.find((p) => p.priceVnd > 0);
  if (!free || !pro) return null;
  const rows: Array<[string, ReactNode, ReactNode]> = [
    ['Giá', vnd(free.priceVnd), `${vnd(pro.priceVnd)} / ${pro.days} ngày`],
    ['Số buổi mỗi ngày', `${free.dailyLimit} buổi`, `${pro.dailyLimit} buổi`],
    ['Chấm CV, so khớp JD, tạo thư xin việc', `${free.cvAiDaily} lượt mỗi ngày`, `${pro.cvAiDaily} lượt mỗi ngày`],
    ['Viết lại từng đoạn thư', `${free.cvRewriteDaily} lượt mỗi ngày`, `${pro.cvRewriteDaily} lượt mỗi ngày`],
    ['Hỏi đáp và vòng code', <Yes key="a" />, <Yes key="b" />],
    ['Nhận xét thang 1–4 có lý do, theo dõi tiến bộ', <Yes key="c" />, <Yes key="d" />],
    ['Thời hạn', 'Không giới hạn', `${pro.days} ngày, gia hạn thì cộng dồn`],
    ['Tự gia hạn, trừ tiền định kỳ', 'Không', 'Không'],
  ];
  return (
    <section aria-labelledby="so-sanh" className="flex flex-col gap-gutter-sm">
      <div className="flex flex-col gap-1">
        <h2 id="so-sanh" className="font-headline text-headline-md text-on-surface">
          Bảng so sánh chi tiết
        </h2>
        <p className="font-body text-body-sm text-on-surface-variant">Đối chiếu quyền lợi hai gói trước khi mua.</p>
      </div>
      <div className="overflow-hidden rounded-lg border border-outline bg-surface-container">
        <table aria-label="So sánh hai gói" className="w-full text-left font-body text-body-sm sm:text-body-md">
          <thead className="bg-surface-container-low font-label text-label-lg text-on-surface-variant">
            <tr>
              <th className="px-gutter-md py-3">Tính năng</th>
              <th className="px-gutter-md py-3">{free.name}</th>
              <th className="px-gutter-md py-3 text-primary-text">{pro.name}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b]) => (
              <tr key={label} className="border-t border-outline">
                <th scope="row" className="px-gutter-md py-3 font-body font-normal text-on-surface">
                  {label}
                </th>
                <td className="px-gutter-md py-3 text-on-surface-variant">{a}</td>
                <td className="px-gutter-md py-3 font-label text-on-surface">{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const FAQ: Array<[string, string]> = [
  [
    'Gói Pro có tự trừ tiền hằng tháng không?',
    'Không. Mỗi lần mua là một lần chuyển khoản cho 30 ngày. Hết hạn, bạn tự về gói miễn phí; muốn dùng tiếp thì gia hạn, số ngày được cộng vào hạn hiện tại.',
  ],
  [
    'Hết hạn Pro thì buổi cũ và nhận xét có mất không?',
    'Không. Chỉ số buổi mỗi ngày trở về mức miễn phí; buổi cũ, nhận xét và tiến bộ giữ nguyên (dữ liệu luyện tập vẫn tự xóa sau 180 ngày theo chính sách dữ liệu).',
  ],
  [
    'Thanh toán bằng cách nào?',
    'Chuyển khoản ngân hàng bằng mã QR qua payOS. Gói Pro bật khi hệ thống nhận xác nhận từ ngân hàng, thường trong vài giây, kèm email xác nhận.',
  ],
  [
    'Lượt chưa dùng có cộng dồn sang hôm sau không?',
    'Không. Số buổi tính theo ngày (giờ Việt Nam) và đặt lại lúc 0h.',
  ],
];

/** Câu hỏi thường gặp (Stitch #21): mở/đóng bằng thẻ details có sẵn của trình duyệt, dùng được bằng bàn phím. */
function Faq() {
  return (
    <section aria-labelledby="hoi-dap" className="flex flex-col gap-gutter-sm">
      <div className="flex flex-col gap-1">
        <h2 id="hoi-dap" className="font-headline text-headline-md text-on-surface">
          Câu hỏi thường gặp
        </h2>
        <p className="font-body text-body-sm text-on-surface-variant">Về thanh toán, gia hạn và dữ liệu luyện tập của bạn.</p>
      </div>
      <div className="divide-y divide-outline rounded-lg border border-outline bg-surface-container">
        {FAQ.map(([q, a], i) => (
          <details key={q} open={i === 0} className="group px-gutter-lg py-gutter-md">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-gutter-sm font-label text-label-lg text-on-surface">
              {q}
              <Icon name="expand_more" className="text-title-md transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2 font-body text-body-md text-on-surface-variant">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

