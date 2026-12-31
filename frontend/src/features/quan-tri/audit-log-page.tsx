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
import { saveBlob } from '@/lib/download';
import { messageOf } from '../luyen-tap/format';
import { ACTION_LABEL, defaultRange, shortId, TARGET_LABEL, vnDateTime } from './nhat-ky-format';
import { SettingsLayout } from './settings-layout';

const CONTROL = 'h-10 w-full rounded-md border border-outline bg-surface px-3 font-body text-body-md text-on-surface';
const LABEL = 'font-label text-label-lg text-on-surface';
const PRESETS = [7, 30, 90];
const CUSTOM = 'custom';
const RANGE_ERROR = '"Từ ngày" phải trước hoặc bằng "Đến ngày".';

/** Trang /quan-tri/nhat-ky (FR-46, màn 45): ai làm gì, với đối tượng nào, lúc nào. Chỉ đọc. */
export function AuditLogPage() {
  return <ProtectedPage role="ADMIN">{(s) => <AuditLogView token={s.token} />}</ProtectedPage>;
}

export function AuditLogView({ token }: { token: string }) {
  const [action, setAction] = useState<AdminAction | ''>('');
  const [actorId, setActorId] = useState('');
  const [actors, setActors] = useState<{ id: string; name: string }[]>([]);
  const [preset, setPreset] = useState('30');
  const [range, setRange] = useState(() => defaultRange());
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  /** Kết quả gắn với khóa của bộ lọc: khóa khác khóa hiện tại thì coi như đang tải (không xóa state trong effect). */
  const [result, setResult] = useState<{ key: string; items: AuditLogEntry[]; cursor: string | null } | null>(null);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const ids = { actor: useId(), action: useId(), preset: useId(), from: useId(), to: useId() };

  const invalid = !range.from || !range.to || range.from > range.to;
  const query = { ...(action ? { action } : {}), ...(actorId ? { actorId } : {}), from: range.from, to: range.to };
  const key = `${action}|${actorId}|${range.from}|${range.to}|${attempt}`;

  useEffect(() => {
    let cancelled = false;
    adminApi
      .auditActors(token)
      .then((list) => !cancelled && setActors(list))
      .catch(() => undefined); // Không có danh sách thì chỉ mất ô lọc theo người, vẫn xem được nhật ký.
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (invalid) return;
    let cancelled = false;
    adminApi
      .auditLogs(token, { ...(action ? { action } : {}), ...(actorId ? { actorId } : {}), from: range.from, to: range.to })
      .then((page) => !cancelled && setResult({ key, items: page.items, cursor: page.nextCursor }))
      .catch((e: unknown) => !cancelled && setFailed({ key, message: messageOf(e) }));
    return () => {
      cancelled = true;
    };
  }, [token, action, actorId, range.from, range.to, invalid, key]);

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

  function choosePreset(value: string) {
    setPreset(value);
    if (value !== CUSTOM) setRange(defaultRange(new Date(), Number(value)));
  }

  async function exportCsv() {
    setExporting(true);
    setExportError(null);
    try {
      saveBlob(await adminApi.exportAuditLogs(token, query), `nhat-ky-${range.from}-den-${range.to}.csv`);
    } catch (e) {
      setExportError(messageOf(e));
    } finally {
      setExporting(false);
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
    <SettingsLayout
      current="/nhat-ky"
      title="Nhật ký thao tác"
      description="Các thao tác ghi của quản trị viên. Chỉ có mã đối tượng, không có email hay nội dung. Tự xóa sau 12 tháng."
      actions={
        <Button loading={exporting} disabled={invalid} onClick={() => void exportCsv()}>
          <Icon name="download" className="text-title-md" />
          Xuất CSV
        </Button>
      }
    >
      {exportError && <Alert tone="error">{exportError}</Alert>}

      <Card className="grid gap-gutter-md p-gutter-md md:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.actor} className={LABEL}>
            Người thực hiện
          </label>
          <select id={ids.actor} value={actorId} onChange={(e) => setActorId(e.target.value)} className={CONTROL}>
            <option value="">Tất cả người dùng</option>
            {actors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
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
          <label htmlFor={ids.preset} className={LABEL}>
            Khoảng ngày
          </label>
          <select id={ids.preset} value={preset} onChange={(e) => choosePreset(e.target.value)} className={CONTROL}>
            {PRESETS.map((d) => (
              <option key={d} value={d}>
                {`${d} ngày qua`}
              </option>
            ))}
            <option value={CUSTOM}>Tùy chọn</option>
          </select>
        </div>
        {preset === CUSTOM && (
          <>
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
          </>
        )}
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
    </SettingsLayout>
  );
}
