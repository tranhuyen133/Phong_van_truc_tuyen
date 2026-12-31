'use client';

import { useEffect, useId, useState } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { adminApi, type AdminAction, type AuditLogEntry } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { ACTION_LABEL, defaultRange, shortId, TARGET_LABEL, vnDateTime } from './nhat-ky-format';

const CONTROL = 'h-10 w-full rounded-md border border-outline bg-surface px-3 font-body text-body-md text-on-surface';
const LABEL = 'font-label text-label-lg text-on-surface';
const RANGE_ERROR = '"Từ ngày" phải trước hoặc bằng "Đến ngày".';

/** Trang /quan-tri/nhat-ky (FR-46, màn 45): ai làm gì, với đối tượng nào, lúc nào. Chỉ đọc. */
export function AuditLogPage() {
  return <ProtectedPage role="ADMIN">{(s) => <AuditLogView token={s.token} />}</ProtectedPage>;
}

export function AuditLogView({ token }: { token: string }) {
  const [action, setAction] = useState<AdminAction | ''>('');
  const [range, setRange] = useState(() => defaultRange());
  /** Kết quả gắn với khóa của bộ lọc: khóa khác khóa hiện tại thì coi như đang tải (không xóa state trong effect). */
  const [result, setResult] = useState<{ key: string; items: AuditLogEntry[]; cursor: string | null } | null>(null);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const ids = { action: useId(), from: useId(), to: useId() };

  const invalid = !range.from || !range.to || range.from > range.to;
  const query = { ...(action ? { action } : {}), from: range.from, to: range.to };
  const key = `${action}|${range.from}|${range.to}|${attempt}`;

  useEffect(() => {
    if (invalid) return;
    let cancelled = false;
    adminApi
      .auditLogs(token, { ...(action ? { action } : {}), from: range.from, to: range.to })
      .then((page) => !cancelled && setResult({ key, items: page.items, cursor: page.nextCursor }))
      .catch((e: unknown) => !cancelled && setFailed({ key, message: messageOf(e) }));
    return () => {
      cancelled = true;
    };
  }, [token, action, range.from, range.to, invalid, key]);

  const current = result?.key === key ? result : null;
  const error = failed?.key === key ? failed.message : null;
  const items = current?.items ?? null;
  const cursor = current?.cursor ?? null;

  async function loadMore() {
    if (!current?.cursor) return;
    setMore(true);
    setMoreError(null);
    try {
      const page = await adminApi.auditLogs(token, { ...query, cursor: current.cursor });
      setResult((r) => (r && r.key === key ? { key, items: [...r.items, ...page.items], cursor: page.nextCursor } : r));
    } catch (e) {
      setMoreError(messageOf(e));
    } finally {
      setMore(false);
    }
  }

  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(id);
    } catch {
      // Trình duyệt chặn bộ nhớ tạm: bỏ qua, mã đầy đủ vẫn hiện khi rê chuột.
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">Nhật ký thao tác</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Các thao tác ghi của quản trị viên. Chỉ có mã đối tượng, không có email hay nội dung. Tự xóa sau 12 tháng.
        </p>
      </header>

      <Card className="grid gap-gutter-md p-gutter-md md:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.action} className={LABEL}>
            Loại thao tác
          </label>
          <select id={ids.action} value={action} onChange={(e) => setAction(e.target.value as AdminAction | '')} className={CONTROL}>
            <option value="">Tất cả thao tác</option>
            {(Object.keys(ACTION_LABEL) as AdminAction[]).map((a) => (
              <option key={a} value={a}>
                {ACTION_LABEL[a].label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.from} className={LABEL}>
            Từ ngày
          </label>
          <input
            id={ids.from}
            type="date"
            value={range.from}
            onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
            className={CONTROL}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.to} className={LABEL}>
            Đến ngày
          </label>
          <input
            id={ids.to}
            type="date"
            value={range.to}
            onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
            className={CONTROL}
          />
        </div>
      </Card>

      {invalid ? (
        <Alert tone="error">{RANGE_ERROR}</Alert>
      ) : error ? (
        <div className="flex flex-col gap-gutter-md">
          <Alert tone="error">{error}</Alert>
          <div>
            <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
              Thử lại
            </Button>
          </div>
        </div>
      ) : !items ? (
        <div className="flex flex-col gap-gutter-sm" aria-label="Đang tải">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : items.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Chưa có thao tác nào trong khoảng này.</p>
      ) : (
        <Card className="p-gutter-md">
          <table aria-label="Nhật ký thao tác" className="w-full text-left font-body text-body-sm">
            {/* Điện thoại: mỗi dòng một khối (ẩn hàng tiêu đề, ô xếp dọc) để không cuộn ngang. */}
            <thead className="hidden text-on-surface-variant md:table-header-group">
              <tr>
                <th className="py-2 pr-4 font-label">Thời gian</th>
                <th className="py-2 pr-4 font-label">Người thực hiện</th>
                <th className="py-2 pr-4 font-label">Thao tác</th>
                <th className="py-2 font-label">Đối tượng</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.id} className="grid grid-cols-2 gap-x-gutter-md gap-y-1 border-t border-outline py-3 md:table-row md:py-0">
                  <td className="font-mono text-mono-md text-on-surface-variant md:py-3 md:pr-4">{vnDateTime(e.createdAt)}</td>
                  <td className="text-right text-on-surface md:py-3 md:pr-4 md:text-left">
                    {e.actor ? e.actor.name : <span className="text-on-surface-variant">Tài khoản đã xóa</span>}
                  </td>
                  <td className="md:py-3 md:pr-4">
                    <Badge tone={ACTION_LABEL[e.action].tone}>{ACTION_LABEL[e.action].label}</Badge>
                  </td>
                  <td className="flex items-center justify-end gap-1 text-on-surface md:table-cell md:py-3">
                    <span title={e.targetId}>{`${TARGET_LABEL[e.targetType]} · ${shortId(e.targetId)}`}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Chép mã ${e.targetId}`}
                      onClick={() => void copy(e.targetId)}
                      className="ml-1"
                    >
                      <Icon name={copied === e.targetId ? 'check' : 'content_copy'} className="text-title-md" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {moreError && (
            <Alert tone="error" className="mt-gutter-md">
              {moreError}
            </Alert>
          )}
          {cursor && (
            <div className="mt-gutter-md flex justify-center">
              <Button variant="secondary" loading={more} onClick={() => void loadMore()}>
                Xem thêm
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
