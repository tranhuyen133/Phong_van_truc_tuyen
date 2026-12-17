'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import {
  adminApi,
  type AdminCriterion,
  type AdminTrack,
  type CriterionScope,
  type TrackLevel,
} from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import {
  activationBlock,
  countedActive,
  LEVELS,
  levelLabel,
  MAX_ACTIVE_CRITERIA,
  MIN_ACTIVE_CRITERIA,
  moveId,
  SCOPE_LABEL,
} from './cau-hinh-format';

const CONTROL = 'h-10 w-full rounded-md border border-outline bg-surface px-3 font-body text-body-md text-on-surface';
const LABEL = 'font-label text-label-lg text-on-surface';

function StatusBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? 'success' : 'neutral'}>{active ? 'Đang bật' : 'Đang tắt'}</Badge>;
}

function criteriaSummary(criteria: AdminCriterion[]): string {
  const code = criteria.filter((c) => c.active && c.appliesTo === 'CODE').length;
  return `${countedActive(criteria)} hỏi đáp${code ? ` · ${code} vòng code` : ''}`;
}

/** Ô chọn cấp độ (ít nhất một). */
function LevelPicker({ value, onChange, error }: { value: TrackLevel[]; onChange: (v: TrackLevel[]) => void; error?: string }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={`${LABEL} mb-2`}>Cấp độ</legend>
      <div className="flex flex-wrap gap-x-gutter-md gap-y-2">
        {LEVELS.map((l) => (
          <Checkbox
            key={l.value}
            label={l.label}
            checked={value.includes(l.value)}
            onChange={(e) => onChange(e.target.checked ? [...value, l.value] : value.filter((x) => x !== l.value))}
          />
        ))}
      </div>
      {error && <p className="font-body text-body-sm text-error">{error}</p>}
    </fieldset>
  );
}

/* ---------------------------------- Danh sách ---------------------------------- */

/** Trang /quan-tri/cau-hinh (FR-21): danh sách vị trí luyện tập, thêm vị trí. */
export function TrackListPage() {
  const router = useRouter();
  return (
    <ProtectedPage role="ADMIN">
      {(s) => <TrackListView token={s.token} onOpen={(id) => router.push(`/quan-tri/cau-hinh/${id}`)} />}
    </ProtectedPage>
  );
}

export function TrackListView({ token, onOpen }: { token: string; onOpen: (id: string) => void }) {
  const [tracks, setTracks] = useState<AdminTrack[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .tracks(token)
      .then((t) => !cancelled && setTracks(t))
      .catch((e: unknown) => !cancelled && setError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-md md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Cấu hình vị trí</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Vị trí luyện tập và tiêu chí chấm. Không xóa hẳn được: vị trí hay tiêu chí không dùng nữa thì tắt đi.
          </p>
          {/* FR-45: trên điện thoại "Đề vòng code" không có ở thanh dưới, vào từ đây. */}
          <Link href="/quan-tri/de" className="inline-flex items-center gap-1 self-start font-label text-label-lg text-primary hover:underline">
            <Icon name="code" className="text-title-md" />
            Đề vòng code
          </Link>
        </div>
        {!creating && (
          <Button onClick={() => setCreating(true)} className="self-start md:self-auto">
            <Icon name="add" className="text-title-md" />
            Thêm vị trí
          </Button>
        )}
      </header>

      {creating && <CreateTrackForm token={token} onCancel={() => setCreating(false)} onCreated={onOpen} />}

      {error ? (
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
      ) : !tracks ? (
        <div className="flex flex-col gap-gutter-sm" aria-label="Đang tải">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : tracks.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Chưa có vị trí nào.</p>
      ) : (
        <Card className="p-gutter-md">
          <table aria-label="Vị trí luyện tập" className="w-full text-left font-body text-body-sm">
            {/* Điện thoại: mỗi dòng một khối (ẩn hàng tiêu đề, ô xếp dọc) để không cuộn ngang. */}
            <thead className="hidden text-on-surface-variant md:table-header-group">
              <tr>
                <th className="py-2 pr-4 font-label">Ngành</th>
                <th className="py-2 pr-4 font-label">Vị trí</th>
                <th className="py-2 pr-4 font-label">Cấp độ</th>
                <th className="py-2 pr-4 font-label">Tiêu chí đang bật</th>
                <th className="py-2 pr-4 font-label">Số buổi</th>
                <th className="py-2 pr-4 font-label">Trạng thái</th>
                <th className="py-2 font-label">
                  <span className="sr-only">Sửa</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((t) => (
                <tr key={t.id} className="flex flex-col gap-1 border-t border-outline py-3 md:table-row md:py-0">
                  <td className="font-mono text-mono-md text-on-surface-variant md:py-3 md:pr-4">{t.industry}</td>
                  <td className="md:py-3 md:pr-4">
                    <span className="font-label text-label-lg text-on-surface">{t.nameVi}</span>
                    <span className="block font-mono text-mono-md text-on-surface-variant">{t.slug}</span>
                  </td>
                  <td className="text-on-surface md:py-3 md:pr-4">{t.levels.map(levelLabel).join(', ')}</td>
                  <td className="text-on-surface md:py-3 md:pr-4">
                    <span className="text-on-surface-variant md:hidden">Tiêu chí đang bật: </span>
                    {criteriaSummary(t.criteria)}
                  </td>
                  <td className="text-on-surface md:py-3 md:pr-4">
                    <span className="text-on-surface-variant md:hidden">Số buổi: </span>
                    <span>{t.sessionCount}</span>
                  </td>
                  <td className="md:py-3 md:pr-4">
                    <StatusBadge active={t.active} />
                  </td>
                  <td className="md:py-3 md:text-right">
                    <Link
                      href={`/quan-tri/cau-hinh/${t.id}`}
                      aria-label={`Sửa ${t.nameVi}`}
                      className="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:underline"
                    >
                      <Icon name="edit" className="text-title-md" />
                      Sửa
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function CreateTrackForm({ token, onCancel, onCreated }: { token: string; onCancel: () => void; onCreated: (id: string) => void }) {
  const [form, setForm] = useState({ industry: '', slug: '', nameVi: '', nameEn: '' });
  const [levels, setLevels] = useState<TrackLevel[]>([]);
  const [levelError, setLevelError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (levels.length === 0) {
      setLevelError('Chọn ít nhất một cấp độ.');
      return;
    }
    setLevelError(undefined);
    setError(null);
    setSaving(true);
    try {
      const t = await adminApi.createTrack(token, {
        industry: form.industry.trim(),
        slug: form.slug.trim(),
        nameVi: form.nameVi.trim(),
        nameEn: form.nameEn.trim(),
        levels,
      });
      onCreated(t.id);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-gutter-md">
      <form aria-label="Thêm vị trí" onSubmit={(e) => void submit(e)} className="flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-lg text-on-surface">Vị trí mới</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Vị trí mới ở trạng thái tắt; thêm đủ {MIN_ACTIVE_CRITERIA} tiêu chí hỏi đáp rồi bật. Ngành và mã vị trí không đổi được sau khi tạo.
        </p>
        <div className="grid gap-gutter-md md:grid-cols-2">
          <TextField label="Ngành" value={form.industry} onChange={set('industry')} required maxLength={40} hint="Ví dụ: it, tai-chinh" />
          <TextField label="Mã vị trí" value={form.slug} onChange={set('slug')} required maxLength={60} hint="Chữ thường không dấu, số, gạch ngang" />
          <TextField label="Tên tiếng Việt" value={form.nameVi} onChange={set('nameVi')} required maxLength={120} />
          <TextField label="Tên tiếng Anh" value={form.nameEn} onChange={set('nameEn')} required maxLength={120} />
        </div>
        <LevelPicker value={levels} onChange={setLevels} error={levelError} />
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap gap-gutter-sm">
          <Button type="submit" loading={saving}>
            Tạo vị trí
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Hủy
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ---------------------------------- Sửa một vị trí ---------------------------------- */

/** Trang /quan-tri/cau-hinh/[id] (FR-21): sửa vị trí, bật/tắt, tiêu chí chấm. */
export function TrackEditPage() {
  const { id: trackId } = useParams<{ id: string }>();
  return <ProtectedPage role="ADMIN">{(s) => <TrackEditView token={s.token} trackId={trackId} />}</ProtectedPage>;
}

export function TrackEditView({ token, trackId }: { token: string; trackId: string }) {
  const [track, setTrack] = useState<AdminTrack | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .tracks(token)
      .then((all) => !cancelled && setTrack(all.find((t) => t.id === trackId) ?? null))
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, trackId]);

  /** Chạy một thao tác ghi: khóa nút theo `tag`, hiện lỗi server nếu có. */
  async function run(tag: string, work: () => Promise<void>, done?: string) {
    setBusy(tag);
    setActionError(null);
    setNotice(null);
    try {
      await work();
      if (done) setNotice(done);
    } catch (e) {
      setActionError(messageOf(e));
    } finally {
      setBusy(null);
    }
  }

  if (loadError) return <Alert tone="error">{loadError}</Alert>;
  if (track === undefined) {
    return (
      <div className="flex flex-col gap-gutter-sm" aria-label="Đang tải">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (track === null) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <Alert tone="error">Không tìm thấy vị trí.</Alert>
        <BackLink />
      </div>
    );
  }

  const t = track;
  const block = activationBlock(t);
  const active = countedActive(t.criteria);
  const replaceCriterion = (c: AdminCriterion) => setTrack({ ...t, criteria: t.criteria.map((x) => (x.id === c.id ? c : x)) });

  function move(index: number, delta: -1 | 1) {
    const ids = moveId(
      t.criteria.map((c) => c.id),
      index,
      delta,
    );
    const byId = new Map(t.criteria.map((c) => [c.id, c]));
    setTrack({ ...t, criteria: ids.map((id) => byId.get(id)!) });
    void run('order', async () => {
      try {
        setTrack(await adminApi.reorderCriteria(token, t.id, ids));
      } catch (e) {
        setTrack(t); // Server từ chối: trả lại thứ tự cũ để màn hình khớp dữ liệu thật.
        throw e;
      }
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <BackLink />
      <header className="flex flex-col gap-gutter-sm md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-on-surface">{t.nameVi}</h1>
            <StatusBadge active={t.active} />
          </div>
          <p className="font-mono text-mono-md text-on-surface-variant">
            {t.industry} / {t.slug} · {t.sessionCount} buổi đã tạo
          </p>
        </div>
        <div className="flex flex-col gap-1 md:items-end">
          <Button
            variant={t.active ? 'secondary' : 'primary'}
            disabled={Boolean(block)}
            loading={busy === 'track-active'}
            onClick={() =>
              void run(
                'track-active',
                async () => setTrack(await adminApi.updateTrack(token, t.id, { active: !t.active })),
                t.active ? 'Đã tắt vị trí: người tìm việc không tạo buổi mới được.' : 'Đã bật vị trí.',
              )
            }
          >
            {t.active ? 'Tắt vị trí' : 'Bật vị trí'}
          </Button>
          {block && <p className="font-body text-body-sm text-on-surface-variant">{block}</p>}
        </div>
      </header>

      {actionError && <Alert tone="error">{actionError}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="grid gap-gutter-lg lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-start">
        <TrackInfoForm
          key={`${t.nameVi}|${t.nameEn}|${t.levels.join()}|${t.interviewerBrief ?? ''}`}
          track={t}
          saving={busy === 'info'}
          onSave={(input) =>
            void run('info', async () => setTrack(await adminApi.updateTrack(token, t.id, input)), 'Đã lưu thông tin vị trí.')
          }
        />

        <Card className="flex flex-col gap-gutter-md p-gutter-md">
          <div className="flex flex-col gap-1">
            <h2 className="font-title text-title-lg text-on-surface">Tiêu chí chấm</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              {active}/{MAX_ACTIVE_CRITERIA} tiêu chí hỏi đáp đang bật. Mã tiêu chí và loại buổi không đổi được (nhận xét cũ và
              tiến bộ dựa vào mã). Đổi tên không làm đổi nhận xét đã chấm.
            </p>
          </div>
          <ol className="flex flex-col gap-gutter-sm">
            {t.criteria.map((c, i) => (
              <CriterionItem
                key={c.id}
                criterion={c}
                index={i}
                last={i === t.criteria.length - 1}
                busy={busy}
                onMove={move}
                onToggle={() =>
                  void run(`toggle-${c.id}`, async () =>
                    replaceCriterion(await adminApi.updateCriterion(token, t.id, c.id, { active: !c.active })),
                  )
                }
                onSave={(input, close) =>
                  void run(`save-${c.id}`, async () => {
                    replaceCriterion(await adminApi.updateCriterion(token, t.id, c.id, input));
                    close();
                  })
                }
              />
            ))}
          </ol>
          {t.criteria.length === 0 && (
            <p className="font-body text-body-md text-on-surface-variant">Chưa có tiêu chí nào.</p>
          )}
          {adding ? (
            <AddCriterionForm
              saving={busy === 'add'}
              onCancel={() => setAdding(false)}
              onSave={(input) =>
                void run('add', async () => {
                  const c = await adminApi.createCriterion(token, t.id, input);
                  setTrack({ ...t, criteria: [...t.criteria, c] });
                  setAdding(false);
                })
              }
            />
          ) : (
            <Button variant="secondary" onClick={() => setAdding(true)} className="self-start">
              <Icon name="add" className="text-title-md" />
              Thêm tiêu chí
            </Button>
          )}
        </Card>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/quan-tri/cau-hinh" className="inline-flex items-center gap-1 self-start font-label text-label-lg text-primary hover:underline">
      <Icon name="arrow_back" className="text-title-md" />
      Cấu hình vị trí
    </Link>
  );
}

function TrackInfoForm({
  track,
  saving,
  onSave,
}: {
  track: AdminTrack;
  saving: boolean;
  onSave: (input: { nameVi: string; nameEn: string; levels: TrackLevel[]; interviewerBrief: string | null }) => void;
}) {
  const [nameVi, setNameVi] = useState(track.nameVi);
  const [brief, setBrief] = useState(track.interviewerBrief ?? '');
  const [nameEn, setNameEn] = useState(track.nameEn);
  const [levels, setLevels] = useState<TrackLevel[]>(track.levels as TrackLevel[]);
  const [levelError, setLevelError] = useState<string | undefined>();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (levels.length === 0) {
      setLevelError('Chọn ít nhất một cấp độ.');
      return;
    }
    setLevelError(undefined);
    onSave({ nameVi: nameVi.trim(), nameEn: nameEn.trim(), levels, interviewerBrief: brief.trim() || null });
  }

  return (
    <Card className="p-gutter-md lg:sticky lg:top-gutter-lg">
      <form aria-label="Thông tin vị trí" onSubmit={submit} className="flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-lg text-on-surface">Thông tin vị trí</h2>
        <TextField label="Tên tiếng Việt" value={nameVi} onChange={(e) => setNameVi(e.target.value)} required maxLength={120} />
        <TextField label="Tên tiếng Anh" value={nameEn} onChange={(e) => setNameEn(e.target.value)} required maxLength={120} />
        <LevelPicker value={levels} onChange={setLevels} error={levelError} />
        <TextArea
          label="Hướng dẫn cho người phỏng vấn AI"
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          rows={6}
          maxLength={2000}
          hint="Cách AI hỏi riêng cho vị trí này. Để trống thì AI hỏi theo mặc định."
        />
        <Button type="submit" loading={saving} className="self-start">
          Lưu thông tin
        </Button>
      </form>
    </Card>
  );
}

function CriterionItem({
  criterion: c,
  index,
  last,
  busy,
  onMove,
  onToggle,
  onSave,
}: {
  criterion: AdminCriterion;
  index: number;
  last: boolean;
  busy: string | null;
  onMove: (index: number, delta: -1 | 1) => void;
  onToggle: () => void;
  onSave: (input: { nameVi: string; nameEn: string; description: string }, close: () => void) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ nameVi: c.nameVi, nameEn: c.nameEn, description: c.description });
  const ordering = busy === 'order';

  function startEdit() {
    setDraft({ nameVi: c.nameVi, nameEn: c.nameEn, description: c.description });
    setEditing(true);
  }

  return (
    <li className="flex flex-col gap-gutter-sm rounded-lg border border-outline p-gutter-md">
      <div className="flex items-start gap-gutter-sm">
        <span className="mt-0.5 font-mono text-mono-md text-on-surface-variant">{String(index + 1).padStart(2, '0')}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`font-label text-label-lg ${c.active ? 'text-on-surface' : 'text-on-surface-variant line-through'}`}>
              {c.nameVi}
            </span>
            <Badge tone={c.appliesTo === 'CODE' ? 'accent' : 'primary'}>{SCOPE_LABEL[c.appliesTo]}</Badge>
            {!c.active && <Badge>Đang tắt</Badge>}
          </div>
          <span className="font-mono text-mono-md text-on-surface-variant">{c.key}</span>
          {!editing && <p className="font-body text-body-sm text-on-surface-variant">{c.description}</p>}
        </div>
        <div className="flex shrink-0 items-center">
          <Button size="sm" variant="ghost" aria-label={`Đưa ${c.nameVi} lên`} disabled={index === 0 || ordering} onClick={() => onMove(index, -1)}>
            <Icon name="arrow_upward" className="text-title-md" />
          </Button>
          <Button size="sm" variant="ghost" aria-label={`Đưa ${c.nameVi} xuống`} disabled={last || ordering} onClick={() => onMove(index, 1)}>
            <Icon name="arrow_downward" className="text-title-md" />
          </Button>
        </div>
      </div>

      {editing ? (
        <form
          aria-label={`Sửa ${c.nameVi}`}
          onSubmit={(e) => {
            e.preventDefault();
            onSave(
              { nameVi: draft.nameVi.trim(), nameEn: draft.nameEn.trim(), description: draft.description.trim() },
              () => setEditing(false),
            );
          }}
          className="flex flex-col gap-gutter-sm"
        >
          <div className="grid gap-gutter-sm md:grid-cols-2">
            <TextField label="Tên tiếng Việt" value={draft.nameVi} onChange={(e) => setDraft((d) => ({ ...d, nameVi: e.target.value }))} required maxLength={120} />
            <TextField label="Tên tiếng Anh" value={draft.nameEn} onChange={(e) => setDraft((d) => ({ ...d, nameEn: e.target.value }))} required maxLength={120} />
          </div>
          <TextArea
            label="Mô tả"
            hint="AI dùng mô tả này khi chấm. Tối đa 1000 ký tự."
            value={draft.description}
            onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            required
            maxLength={1000}
            rows={3}
          />
          <div className="flex flex-wrap gap-gutter-sm">
            <Button type="submit" size="sm" loading={busy === `save-${c.id}`}>
              Lưu tiêu chí
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Hủy
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-gutter-sm pl-7">
          <Button size="sm" variant="secondary" aria-label={`Sửa ${c.nameVi}`} onClick={startEdit}>
            Sửa
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`${c.active ? 'Tắt' : 'Bật'} ${c.nameVi}`}
            loading={busy === `toggle-${c.id}`}
            onClick={onToggle}
          >
            {c.active ? 'Tắt' : 'Bật'}
          </Button>
        </div>
      )}
    </li>
  );
}

function AddCriterionForm({
  saving,
  onCancel,
  onSave,
}: {
  saving: boolean;
  onCancel: () => void;
  onSave: (input: { key: string; nameVi: string; nameEn: string; description: string; appliesTo: CriterionScope }) => void;
}) {
  const [form, setForm] = useState({ key: '', nameVi: '', nameEn: '', description: '' });
  const [appliesTo, setAppliesTo] = useState<CriterionScope>('VERBAL');
  const scopeId = useId();
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form
      aria-label="Thêm tiêu chí"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          key: form.key.trim(),
          nameVi: form.nameVi.trim(),
          nameEn: form.nameEn.trim(),
          description: form.description.trim(),
          appliesTo,
        });
      }}
      className="flex flex-col gap-gutter-sm rounded-lg border border-dashed border-outline p-gutter-md"
    >
      <h3 className="font-title text-title-md text-on-surface">Tiêu chí mới</h3>
      <div className="grid gap-gutter-sm md:grid-cols-2">
        <TextField label="Mã tiêu chí" value={form.key} onChange={set('key')} required maxLength={60} hint="Chữ thường không dấu, số, gạch dưới" />
        <div className="flex flex-col gap-2">
          <label htmlFor={scopeId} className={LABEL}>
            Dùng cho
          </label>
          <select id={scopeId} value={appliesTo} onChange={(e) => setAppliesTo(e.target.value as CriterionScope)} className={CONTROL}>
            {(Object.keys(SCOPE_LABEL) as CriterionScope[]).map((s) => (
              <option key={s} value={s}>
                {SCOPE_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <TextField label="Tên tiếng Việt" value={form.nameVi} onChange={set('nameVi')} required maxLength={120} />
        <TextField label="Tên tiếng Anh" value={form.nameEn} onChange={set('nameEn')} required maxLength={120} />
      </div>
      <TextArea label="Mô tả" value={form.description} onChange={set('description')} required maxLength={1000} rows={3} hint="AI dùng mô tả này khi chấm." />
      <div className="flex flex-wrap gap-gutter-sm">
        <Button type="submit" size="sm" loading={saving}>
          Lưu tiêu chí
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Hủy
        </Button>
      </div>
    </form>
  );
}
