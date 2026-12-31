'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { ApiError, adminApi, type AdminOrder, type AdminOrdersReport } from '@/lib/api';
import { PAYMENT_STATUS, vnd, vnDate } from '../goi/format';
import { messageOf } from '../luyen-tap/format';
import { FIRST_BILLING_MONTH, last12Months, monthLabel } from './thang';

/** API trả tối đa chừng này đơn mỗi tháng. */
const MAX_ORDERS = 500;
const PLAN_LABEL: Record<string, string> = { PRO_30: 'Pro 30 ngày' };
const STATUSES = Object.keys(PAYMENT_STATUS) as AdminOrder['status'][];
const SELECT = 'h-10 rounded-md border border-outline bg-surface px-3 font-body text-body-md text-on-surface';

/** /quan-tri/thanh-toan — spec quan-tri-don: đơn và doanh thu theo tháng, cấp Pro thủ công. Chỉ ADMIN. */
export function BillingAdminPage() {
  return <ProtectedPage role="ADMIN">{(s) => <View session={s} />}</ProtectedPage>;
}

function View({ session }: { session: AppSession }) {
  const initial = useSearchParams().get('thang');
  const [month, setMonth] = useState<string | undefined>(initial && /^\d{4}-\d{2}$/.test(initial) ? initial : undefined);
  /** Tháng hiện tại theo server: lần tải không kèm tháng trả về nó; có ?thang= thì lấy mốc là tháng đó. */
  const [anchor, setAnchor] = useState<string | null>(null);
  const [data, setData] = useState<AdminOrdersReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const monthId = useId();

  useEffect(() => {
    let cancelled = false;
    adminApi
      .orders(session.token, month)
      .then((r) => {
        if (cancelled) return;
        setData(r);
        setAnchor((a) => a ?? r.month);
      })
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [session.token, month, attempt]);

  const months = anchor ? last12Months(anchor).filter((m) => m >= FIRST_BILLING_MONTH) : [];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Thanh toán</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Đơn mua gói và doanh thu theo tháng. Không hiện email hay tên người mua.
          </p>
        </div>
        {anchor && (
          <div className="flex flex-col gap-1">
            <label htmlFor={monthId} className="font-label text-label-lg text-on-surface">
              Tháng
            </label>
            <select
              id={monthId}
              value={data?.month ?? anchor}
              onChange={(e) => {
                setError(null);
                setMonth(e.target.value);
              }}
              className={SELECT}
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="flex flex-col gap-gutter-md">
          <Alert tone="error">{error}</Alert>
          <div>
            <Button
              variant="secondary"
              onClick={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}
            >
              Thử lại
            </Button>
          </div>
        </div>
      )}

      {!data && !error && (
        <div className="flex flex-col gap-gutter-md" aria-label="Đang tải">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      )}

      {data && (
        <>
          <Summary data={data} />
          <OrdersCard key={data.month} data={data} />
        </>
      )}

      <GrantForm token={session.token} />
    </div>
  );
}

function Summary({ data }: { data: AdminOrdersReport }) {
  const mismatch = data.orders.filter((o) => o.status === 'AMOUNT_MISMATCH').length;
  return (
    <Card aria-label={`Tóm tắt ${monthLabel(data.month).toLowerCase()}`} className="flex flex-col gap-gutter-md p-gutter-lg">
      <h2 className="font-title text-title-md text-on-surface">Doanh thu {monthLabel(data.month).toLowerCase()}</h2>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-headline text-headline-md text-on-surface">{vnd(data.revenueVnd)}</span>
        <span className="font-body text-body-md text-on-surface-variant">{data.paidCount} đơn đã thanh toán</span>
      </p>
      <p className="font-body text-body-sm text-on-surface-variant">
        Doanh thu tính theo ngày trả; danh sách đơn theo ngày tạo (giờ Việt Nam). Đơn tạo cuối tháng, trả sang tháng sau thì nằm ở danh
        sách tháng này nhưng tính doanh thu tháng sau.
      </p>
      {mismatch > 0 && <Alert tone="warning">{`Cần xử lý tay: ${mismatch} đơn lệch số tiền (chưa bật Pro).`}</Alert>}
      {data.orders.length >= MAX_ORDERS && (
        <Alert tone="info">Chỉ hiện 500 đơn mới nhất của tháng; số đếm theo trạng thái chỉ tính trên 500 đơn này.</Alert>
      )}
    </Card>
  );
}

function OrdersCard({ data }: { data: AdminOrdersReport }) {
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const statusId = useId();
  const searchId = useId();

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    data.orders.forEach((o) => c.set(o.status, (c.get(o.status) ?? 0) + 1));
    return c;
  }, [data.orders]);

  const q = query.trim();
  const shown = data.orders.filter((o) => (!status || o.status === status) && (!q || String(o.orderCode).includes(q)));

  return (
    <Card className="flex flex-col">
      <div className="flex flex-col gap-gutter-md border-b border-outline px-gutter-lg py-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <h2 className="font-title text-title-md text-on-surface">Đơn trong tháng ({data.orders.length})</h2>
        <div className="flex flex-col gap-gutter-sm sm:flex-row">
          <div className="flex flex-col gap-1">
            <label htmlFor={statusId} className="font-label text-label-lg text-on-surface">
              Trạng thái
            </label>
            <select id={statusId} value={status} onChange={(e) => setStatus(e.target.value)} className={SELECT}>
              <option value="">Tất cả ({data.orders.length})</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {`${PAYMENT_STATUS[s].label} (${counts.get(s) ?? 0})`}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={searchId} className="font-label text-label-lg text-on-surface">
              Tìm mã đơn
            </label>
            <input
              id={searchId}
              inputMode="numeric"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={SELECT}
            />
          </div>
        </div>
      </div>
      <div className="p-gutter-lg">
        {data.orders.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Tháng này chưa có đơn nào.</p>
        ) : shown.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Không có đơn nào khớp.</p>
        ) : (
          <table aria-label="Đơn trong tháng" className="w-full text-left font-body text-body-sm">
            {/* Điện thoại: mỗi đơn một khối (ẩn hàng tiêu đề, ô xếp dọc) để không cuộn ngang. */}
            <thead className="hidden text-on-surface-variant md:table-header-group">
              <tr>
                <th className="py-2 pr-4 font-label">Mã đơn</th>
                <th className="py-2 pr-4 font-label">Ngày tạo</th>
                <th className="py-2 pr-4 font-label">Ngày trả</th>
                <th className="py-2 pr-4 font-label">Gói</th>
                <th className="py-2 pr-4 font-label">Số tiền</th>
                <th className="py-2 font-label">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((o) => (
                <tr key={o.orderCode} className="grid grid-cols-2 gap-x-gutter-md gap-y-1 border-t border-outline py-3 md:table-row md:py-0">
                  <td className="col-span-2 font-mono text-mono-md md:py-2 md:pr-4">{o.orderCode}</td>
                  <td className="md:py-2 md:pr-4">
                    <span className="text-on-surface-variant md:hidden">Tạo </span>
                    {vnDate(o.createdAt)}
                  </td>
                  <td className="md:py-2 md:pr-4">
                    <span className="text-on-surface-variant md:hidden">Trả </span>
                    {o.paidAt ? vnDate(o.paidAt) : '—'}
                  </td>
                  <td className="md:py-2 md:pr-4">{PLAN_LABEL[o.planCode] ?? o.planCode}</td>
                  <td className="whitespace-nowrap md:py-2 md:pr-4">{vnd(o.amountVnd)}</td>
                  <td className="col-span-2 md:py-2">
                    <Badge tone={PAYMENT_STATUS[o.status].tone}>{PAYMENT_STATUS[o.status].label}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}

type GrantErrors = Partial<Record<'email' | 'days' | 'reason', string>>;

function validate(email: string, days: string, reason: string): GrantErrors {
  const e: GrantErrors = {};
  if (!email.trim()) e.email = 'Nhập email.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = 'Email không hợp lệ.';
  const n = Number(days);
  if (!Number.isInteger(n) || n < 1 || n > 365) e.days = 'Số ngày từ 1 đến 365.';
  const r = reason.trim().length;
  if (r < 3 || r > 300) e.reason = 'Lý do từ 3 đến 300 ký tự.';
  return e;
}

function GrantForm({ token }: { token: string }) {
  const [email, setEmail] = useState('');
  const [days, setDays] = useState('30');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<GrantErrors>({});
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    const found = validate(email, days, reason);
    setErrors(found);
    if (Object.keys(found).length === 0) setConfirming(true);
  }

  async function grant() {
    setBusy(true);
    try {
      const r = await adminApi.grantPro(token, { email: email.trim(), days: Number(days), reason: reason.trim() });
      setNotice({ tone: 'success', text: `Đã cấp. Pro đến ${vnDate(r.proUntil)}.` });
      setEmail('');
      setDays('30');
      setReason('');
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof ApiError ? err.messages.join(' ') : messageOf(err) });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <Card aria-labelledby="cap-pro">
      <div className="border-b border-outline px-gutter-lg py-gutter-md">
        <h2 id="cap-pro" className="font-title text-title-md text-on-surface">
          Cấp Pro thủ công
        </h2>
        <p className="mt-1 font-body text-body-sm text-on-surface-variant">
          Khi hoàn tiền tay, xử lý đơn lệch số tiền hoặc tặng. Cộng dồn vào hạn hiện tại; mỗi lần cấp được ghi lại kèm lý do.
        </p>
      </div>
      <form noValidate onSubmit={submit} className="flex flex-col gap-gutter-md p-gutter-lg">
        {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
        <div className="grid gap-gutter-md sm:grid-cols-[1fr_10rem]">
          <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
          <TextField
            label="Số ngày"
            inputMode="numeric"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            error={errors.days}
          />
        </div>
        <TextArea label="Lý do" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} error={errors.reason} />
        <div>
          <Button type="submit">Cấp Pro</Button>
        </div>
      </form>
      <Dialog
        open={confirming}
        title={`Cấp ${Number(days)} ngày Pro cho ${email.trim()}?`}
        onClose={() => !busy && setConfirming(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={busy}>
              Hủy
            </Button>
            <Button onClick={() => void grant()} loading={busy}>
              Cấp Pro
            </Button>
          </>
        }
      >
        <p className="font-body text-body-md text-on-surface">Lý do: {reason.trim()}</p>
      </Dialog>
    </Card>
  );
}
