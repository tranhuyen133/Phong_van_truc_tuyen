'use client';

import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { TextField } from '@/components/ui/text-field';
import { adminApi, type ScorecardCriterion, type ScorecardInput, type ScorecardTemplate } from '@/lib/api';
import { confirmDiscard, useUnsavedGuard } from '@/lib/use-unsaved-guard';
import { messageOf } from '../luyen-tap/format';
import { SettingsLayout } from './settings-layout';

const LEVELS = [
  { label: 'Chưa đạt', color: 'text-on-error-container' },
  { label: 'Cần hỗ trợ', color: 'text-on-accent-container' },
  { label: 'Đạt chuẩn', color: 'text-primary-text' },
  { label: 'Xuất sắc', color: 'text-on-success-container' },
];
const MAX_CRITERIA = 10;

interface DraftCriterion extends ScorecardCriterion {
  /** Khóa cho React khi đổi thứ tự; không gửi lên server. */
  key: number;
}
interface Draft {
  /** null = mẫu mới chưa lưu. */
  id: string | null;
  name: string;
  criteria: DraftCriterion[];
}

const toInput = (d: Pick<Draft, 'name' | 'criteria'> | ScorecardTemplate): ScorecardInput => ({
  name: d.name.trim(),
  criteria: d.criteria.map((c) => ({ name: c.name.trim(), required: c.required, levels: c.levels.map((l) => l.trim()) })),
});

/** Câu lỗi đầu tiên, hoặc null khi lưu được. Server kiểm lại cùng quy tắc. */
function problemOf({ name, criteria }: ScorecardInput): string | null {
  if (!name) return 'Nhập tên mẫu.';
  for (const [i, c] of criteria.entries()) {
    if (!c.name) return `Tiêu chí ${i + 1}: nhập tên tiêu chí.`;
    if (c.levels.some((l) => !l)) return `Tiêu chí ${i + 1}: cần đủ mô tả 4 mức.`;
  }
  if (new Set(criteria.map((c) => c.name.toLowerCase())).size < criteria.length) return 'Hai tiêu chí không được trùng tên.';
  if (!criteria.some((c) => c.required)) return 'Cần ít nhất một tiêu chí bắt buộc.';
  return null;
}

/** /quan-tri/cai-dat/mau-scorecard (spec cai-dat-phong-van): mẫu phiếu chấm thang 1–4. Chỉ ADMIN. */
export function ScorecardsPage() {
  return <ProtectedPage role="ADMIN">{(s) => <ScorecardsView token={s.token} />}</ProtectedPage>;
}

export function ScorecardsView({ token }: { token: string }) {
  const nextKey = useRef(0);
  const [templates, setTemplates] = useState<ScorecardTemplate[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  /** Vị trí thẻ đang được kéo. */
  const [dragging, setDragging] = useState<number | null>(null);

  const draftOf = (t: ScorecardTemplate): Draft => ({ id: t.id, name: t.name, criteria: t.criteria.map((c) => ({ ...c, key: nextKey.current++ })) });
  const blank = (): DraftCriterion => ({ key: nextKey.current++, name: '', required: true, levels: ['', '', '', ''] });

  useEffect(() => {
    let cancelled = false;
    adminApi
      .scorecardTemplates(token)
      .then((list) => {
        if (cancelled) return;
        setTemplates(list);
        if (list[0]) setDraft(draftOf(list[0]));
      })
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const saved = templates?.find((t) => t.id === draft?.id);
  const dirty = draft !== null && (saved ? JSON.stringify(toInput(draft)) !== JSON.stringify(toInput(saved)) : true);
  useUnsavedGuard(dirty);

  function edit(change: (d: Draft) => Draft) {
    setNotice(null);
    setDraft((d) => d && change(d));
  }
  const editCriterion = (key: number, p: Partial<ScorecardCriterion>) =>
    edit((d) => ({ ...d, criteria: d.criteria.map((c) => (c.key === key ? { ...c, ...p } : c)) }));
  const move = (from: number, to: number) =>
    edit((d) => {
      const criteria = [...d.criteria];
      criteria.splice(to, 0, ...criteria.splice(from, 1));
      return { ...d, criteria };
    });

  /** Đổi mẫu đang mở; đang sửa dở thì hỏi trước. */
  function open(next: () => Draft) {
    if (dirty && !confirmDiscard()) return;
    setNotice(null);
    setDraft(next());
  }

  async function run(work: () => Promise<string>) {
    setBusy(true);
    setNotice(null);
    try {
      setNotice({ tone: 'success', text: await work() });
    } catch (e) {
      setNotice({ tone: 'error', text: messageOf(e) });
    } finally {
      setBusy(false);
      setDeleting(false);
    }
  }

  function save() {
    if (!draft) return;
    const input = toInput(draft);
    const problem = problemOf(input);
    if (problem) {
      setNotice({ tone: 'error', text: problem });
      return;
    }
    void run(async () => {
      const t = draft.id ? await adminApi.replaceScorecardTemplate(token, draft.id, input) : await adminApi.createScorecardTemplate(token, input);
      setTemplates((l) => (draft.id ? (l ?? []).map((x) => (x.id === t.id ? t : x)) : [...(l ?? []), t]));
      setDraft(draftOf(t));
      return 'Đã lưu mẫu.';
    });
  }

  function duplicate() {
    if (!saved || (dirty && !confirmDiscard())) return;
    void run(async () => {
      const t = await adminApi.duplicateScorecardTemplate(token, saved.id);
      setTemplates((l) => [...(l ?? []), t]);
      setDraft(draftOf(t));
      return `Đã tạo "${t.name}".`;
    });
  }

  const makeDefault = (id: string) =>
    run(async () => {
      const t = await adminApi.setDefaultScorecardTemplate(token, id);
      setTemplates((l) => (l ?? []).map((x) => ({ ...x, isDefault: x.id === t.id })));
      return `"${t.name}" là mẫu mặc định.`;
    });

  const remove = (id: string) =>
    run(async () => {
      await adminApi.deleteScorecardTemplate(token, id);
      const rest = (templates ?? []).filter((x) => x.id !== id);
      setTemplates(rest);
      const next = rest.find((x) => x.isDefault) ?? rest[0];
      setDraft(next ? draftOf(next) : null);
      return 'Đã xóa mẫu.';
    });

  return (
    <SettingsLayout
      current="/mau-scorecard"
      menu={false}
      title="Mẫu scorecard đánh giá"
      description="Tiêu chí và mô tả 4 mức để mọi phỏng vấn viên chấm như nhau."
      actions={
        <>
          <Button variant="secondary" size="lg" disabled={!saved || busy} onClick={duplicate}>
            <Icon name="content_copy" className="text-title-md" />
            Nhân bản mẫu
          </Button>
          <Button size="lg" disabled={!draft} loading={busy} onClick={save}>
            <Icon name="save" className="text-title-md" />
            Lưu mẫu
          </Button>
        </>
      }
    >
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      {loadError ? (
        <Alert tone="error">{loadError}</Alert>
      ) : !templates ? (
        <div aria-label="Đang tải">
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-gutter-lg lg:flex-row lg:items-start">
          <Card className="flex shrink-0 flex-col gap-gutter-sm p-gutter-md lg:w-72">
            <div className="flex items-center justify-between gap-gutter-md border-b border-outline pb-2">
              <h2 className="font-headline text-title-md text-on-surface">Danh sách mẫu</h2>
              <span className="font-mono text-mono-sm text-on-surface-variant">{templates.length} mẫu</span>
            </div>
            <ul className="flex flex-col gap-gutter-sm">
              {templates.map((t) => {
                const active = t.id === draft?.id;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      disabled={busy}
                      onClick={() => !active && open(() => draftOf(t))}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-md border px-3 py-3 text-left',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                        active ? 'border-primary bg-primary-container' : 'border-outline bg-surface hover:bg-surface-container-low',
                      )}
                    >
                      <span className="min-w-0">
                        <span className={cn('block truncate font-label text-label-lg', active ? 'text-primary-text' : 'text-on-surface')}>{t.name}</span>
                        <span className="block font-body text-body-sm text-on-surface-variant">
                          {t.criteria.length} tiêu chí{t.isDefault && ' · Mặc định'}
                        </span>
                      </span>
                      {active && <Badge className="bg-surface-container text-primary-text">Đang sửa</Badge>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <Button variant="secondary" fullWidth disabled={busy} className="text-primary-text" onClick={() => open(() => ({ id: null, name: '', criteria: [blank()] }))}>
              <Icon name="add" className="text-title-md" />
              Mẫu mới
            </Button>
          </Card>

          {draft && (
            <div className="flex min-w-0 flex-1 flex-col gap-gutter-md">
              <Card className="flex flex-col gap-gutter-md p-gutter-md sm:flex-row sm:items-end">
                <TextField
                  className="flex-1"
                  label="Tên mẫu scorecard"
                  value={draft.name}
                  maxLength={80}
                  onChange={(e) => edit((d) => ({ ...d, name: e.target.value }))}
                />
                {saved && !saved.isDefault && (
                  <div className="flex flex-wrap gap-gutter-sm">
                    <Button variant="secondary" disabled={busy} onClick={() => void makeDefault(saved.id)}>
                      Đặt làm mặc định
                    </Button>
                    <Button variant="ghost" disabled={busy} onClick={() => setDeleting(true)}>
                      Xóa mẫu
                    </Button>
                  </div>
                )}
              </Card>
              <p className="hidden items-center gap-2 font-body text-body-sm text-on-surface-variant md:flex">
                <Icon name="drag_indicator" className="text-title-md" />
                Kéo biểu tượng ở đầu mỗi thẻ, hoặc bấm mũi tên, để đổi thứ tự tiêu chí.
              </p>
              {draft.criteria.map((c, i) => (
                <CriterionCard
                  key={c.key}
                  index={i}
                  total={draft.criteria.length}
                  value={c}
                  dragged={dragging === i}
                  droppable={dragging !== null && dragging !== i}
                  onChange={(p) => editCriterion(c.key, p)}
                  onMove={(to) => move(i, to)}
                  onRemove={() => edit((d) => ({ ...d, criteria: d.criteria.filter((x) => x.key !== c.key) }))}
                  onDragging={(on) => setDragging(on ? i : null)}
                  onDropHere={() => {
                    if (dragging !== null) move(dragging, i);
                    setDragging(null);
                  }}
                />
              ))}
              {draft.criteria.length < MAX_CRITERIA && (
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  className="border-dashed text-primary-text"
                  onClick={() => edit((d) => ({ ...d, criteria: [...d.criteria, blank()] }))}
                >
                  <Icon name="add" className="text-title-md" />
                  Thêm tiêu chí
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <Dialog
        open={deleting}
        title="Xóa mẫu scorecard?"
        onClose={() => setDeleting(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDeleting(false)} disabled={busy}>
              Đóng
            </Button>
            <Button variant="danger" onClick={() => saved && void remove(saved.id)} loading={busy}>
              Xác nhận xóa
            </Button>
          </>
        }
      >
        <p>Mẫu &quot;{saved?.name}&quot; và các tiêu chí của nó sẽ mất, không lấy lại được.</p>
      </Dialog>
    </SettingsLayout>
  );
}

function CriterionCard({
  index,
  total,
  value,
  dragged,
  droppable,
  onChange,
  onMove,
  onRemove,
  onDragging,
  onDropHere,
}: {
  index: number;
  total: number;
  value: ScorecardCriterion;
  dragged: boolean;
  /** Đang có thẻ khác được kéo: thẻ này nhận thả. */
  droppable: boolean;
  onChange: (p: Partial<ScorecardCriterion>) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
  onDragging: (on: boolean) => void;
  onDropHere: () => void;
}) {
  const id = useId();
  const n = index + 1;

  function startDrag(e: DragEvent<HTMLElement>) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index)); // Firefox chỉ cho kéo khi có dữ liệu.
    const card = e.currentTarget.closest('[role="group"]');
    if (card) e.dataTransfer.setDragImage(card, 24, 24);
    onDragging(true);
  }

  return (
    <Card
      role="group"
      aria-label={`Tiêu chí ${n}`}
      onDragOver={(e) => droppable && e.preventDefault()}
      onDrop={(e) => {
        if (!droppable) return;
        e.preventDefault();
        onDropHere();
      }}
      className={cn('flex flex-col gap-gutter-md p-gutter-md sm:p-gutter-lg', dragged && 'opacity-60', droppable && 'border-dashed border-primary')}
    >
      <div className="flex flex-col gap-gutter-sm border-b border-outline pb-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-gutter-sm">
          {/* Kéo thả chỉ dùng được bằng chuột; bàn phím và điện thoại dùng nút mũi tên. */}
          <span
            draggable
            title="Kéo để đổi thứ tự"
            onDragStart={startDrag}
            onDragEnd={() => onDragging(false)}
            className="hidden cursor-grab text-on-surface-variant md:inline-flex"
          >
            <Icon name="drag_indicator" />
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant">{String(n).padStart(2, '0')}</span>
          <input
            aria-label={`Tên tiêu chí ${n}`}
            value={value.name}
            maxLength={80}
            onChange={(e) => onChange({ name: e.target.value })}
            className="h-10 w-full min-w-0 rounded-md border border-outline bg-surface px-3 font-label text-title-md text-on-surface focus:border-primary focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-between gap-1">
          <Switch label="Bắt buộc" checked={value.required} onChange={(e) => onChange({ required: e.target.checked })} />
          <div className="flex">
            <IconButton icon="arrow_upward" label={`Đưa tiêu chí ${n} lên`} disabled={index === 0} onClick={() => onMove(index - 1)} />
            <IconButton icon="arrow_downward" label={`Đưa tiêu chí ${n} xuống`} disabled={n === total} onClick={() => onMove(index + 1)} />
            <IconButton icon="delete" label={`Xóa tiêu chí ${n}`} disabled={total === 1} onClick={onRemove} />
          </div>
        </div>
      </div>
      <div className="grid gap-gutter-sm sm:grid-cols-2">
        {LEVELS.map(({ label, color }, i) => (
          <div key={label} className="flex flex-col gap-1 rounded-md border border-outline bg-surface p-3 focus-within:border-primary">
            <label htmlFor={`${id}-${i}`} className={cn('font-mono text-mono-sm', color)}>
              {`Mức ${i + 1} · ${label}`}
            </label>
            <textarea
              id={`${id}-${i}`}
              rows={2}
              maxLength={300}
              value={value.levels[i]}
              onChange={(e) => onChange({ levels: value.levels.map((l, j) => (j === i ? e.target.value : l)) })}
              className="field-sizing-content min-h-10 w-full resize-none bg-transparent font-body text-body-sm text-on-surface-variant focus:text-on-surface focus:outline-none"
            />
          </div>
        ))}
      </div>
    </Card>
  );
}

function IconButton({ icon, label, disabled, onClick }: { icon: string; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" className="px-2" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      <Icon name={icon} className="text-title-md" />
    </Button>
  );
}
