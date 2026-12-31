'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Initial } from '@/components/ui/initial';
import { SelectField } from '@/components/ui/select-field';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { interviewerApi, type Candidate, type CandidateInput, type CandidatePage } from '@/lib/api';
import { useDebounced } from '@/lib/use-debounced';
import { validateEmail, validateName } from '@/lib/validation';
import { messageOf } from '../luyen-tap/format';
import { vnDateTime } from '../quan-tri/nhat-ky-format';
import { interviewHref, NEW_INTERVIEW_HREF } from './buoi-format';

const PAGE_SIZE = 20;
const NO_FILTER = { q: '', position: '', from: '', to: '' };

/** /phong-van/ung-vien (spec khong-gian-phong-van-vien, màn 5). */
export function CandidatesPage() {
  return <ProtectedPage role="INTERVIEWER">{(s) => <CandidatesView token={s.token} />}</ProtectedPage>;
}

export function CandidatesView({ token }: { token: string }) {
  const [filter, setFilter] = useState(NO_FILTER);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<CandidatePage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Candidate | 'new' | null>(null);
  const [removing, setRemoving] = useState<Candidate | null>(null);
  const q = useDebounced(filter.q.trim());
  const { position, from, to } = filter;
  const invalid = Boolean(from && to && from > to);

  useEffect(() => {
    if (invalid) return;
    let cancelled = false;
    interviewerApi
      .candidates(token, { q, position, from, to, page })
      .then((r) => {
        if (cancelled) return;
        setResult(r);
        setError(null);
      })
      .catch((e: unknown) => !cancelled && setError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, q, position, from, to, page, invalid, attempt]);

  const change = (patch: Partial<typeof NO_FILTER>) => {
    setFilter((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const reload = () => setAttempt((n) => n + 1);
  const filtered = Object.values(filter).some(Boolean);
  const pages = Math.max(1, Math.ceil((result?.total ?? 0) / PAGE_SIZE));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-md md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Ứng viên</h1>
          <p className="font-body text-body-md text-on-surface-variant">Hồ sơ và các buổi phỏng vấn, dùng chung cho mọi phỏng vấn viên.</p>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          <Button variant="secondary" onClick={() => setEditing('new')}>
            <Icon name="person_add" className="text-title-md" />
            Thêm ứng viên
          </Button>
          <Link
            href={NEW_INTERVIEW_HREF}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 font-label text-label-lg text-on-primary hover:bg-primary-text"
          >
            <Icon name="add" className="text-title-md" />
            Tạo buổi phỏng vấn
          </Link>
        </div>
      </header>

      <Card className="grid gap-gutter-md p-gutter-md sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1fr_1fr]">
        <TextField label="Tìm theo tên hoặc email" type="search" value={filter.q} onChange={(e) => change({ q: e.target.value })} />
        <SelectField label="Vị trí" value={position} onChange={(e) => change({ position: e.target.value })}>
          <option value="">Tất cả vị trí</option>
          {(result?.positions ?? []).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </SelectField>
        <TextField label="Có buổi từ ngày" type="date" value={from} invalid={invalid} onChange={(e) => change({ from: e.target.value })} />
        <TextField label="Đến ngày" type="date" value={to} invalid={invalid} onChange={(e) => change({ to: e.target.value })} />
      </Card>

      {invalid ? (
        <Alert tone="error">&quot;Từ ngày&quot; phải trước hoặc bằng &quot;Đến ngày&quot;.</Alert>
      ) : error ? (
        <div className="flex flex-col items-start gap-gutter-md">
          <Alert tone="error">{error}</Alert>
          <Button variant="secondary" onClick={reload}>
            Thử lại
          </Button>
        </div>
      ) : !result ? (
        <div className="flex flex-col gap-gutter-sm" aria-label="Đang tải">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : result.total === 0 && !filtered && result.positions.length === 0 ? (
        <EmptyState icon="group" title="Chưa có ứng viên nào">
          Thêm ứng viên, hoặc tạo buổi phỏng vấn: hồ sơ được tạo cùng lúc.
        </EmptyState>
      ) : result.items.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Không có ứng viên nào khớp.</p>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          <p className="font-body text-body-sm text-on-surface-variant">{result.total} ứng viên</p>
          <Card className="p-gutter-md">
            <CandidateTable items={result.items} onEdit={setEditing} onRemove={setRemoving} />
          </Card>
          {pages > 1 && (
            <nav aria-label="Phân trang" className="flex items-center justify-center gap-gutter-md">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Trang trước
              </Button>
              <span className="font-body text-body-sm text-on-surface-variant">{`Trang ${page}/${pages}`}</span>
              <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                Trang sau
              </Button>
            </nav>
          )}
        </div>
      )}

      {editing && (
        <CandidateDialog
          token={token}
          candidate={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
      {removing && (
        <RemoveDialog
          token={token}
          candidate={removing}
          onClose={() => setRemoving(null)}
          onRemoved={() => {
            setRemoving(null);
            setPage(1);
            reload();
          }}
        />
      )}
    </div>
  );
}

function CandidateTable({ items, onEdit, onRemove }: { items: Candidate[]; onEdit: (c: Candidate) => void; onRemove: (c: Candidate) => void }) {
  const cell = 'lg:py-3 lg:pr-4';
  return (
    <table aria-label="Ứng viên" className="w-full text-left font-body text-body-sm">
      {/* Dưới 1024px mỗi dòng một khối xếp dọc để không cuộn ngang. */}
      <thead className="hidden text-on-surface-variant lg:table-header-group">
        <tr>
          <th className="py-2 pr-4 font-label">Ứng viên</th>
          <th className="py-2 pr-4 font-label">Email</th>
          <th className="py-2 pr-4 font-label">Vị trí</th>
          <th className="py-2 pr-4 font-label">Số buổi</th>
          <th className="py-2 pr-4 font-label">Buổi gần nhất</th>
          <th className="py-2 font-label">
            <span className="sr-only">Thao tác</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((c) => (
          <tr key={c.id} className="flex flex-col gap-1 border-t border-outline py-3 first:border-t-0 lg:table-row lg:py-0 lg:first:border-t">
            <td className={cell}>
              <span className="flex items-center gap-3">
                <Initial name={c.name} />
                <span className="font-label text-label-lg text-on-surface">{c.name}</span>
              </span>
            </td>
            <td className={`break-all font-mono text-mono-md text-on-surface-variant ${cell}`}>{c.email}</td>
            <td className={`text-on-surface ${cell}`}>{c.position}</td>
            <td className={`text-on-surface ${cell}`}>
              <span className="text-on-surface-variant lg:hidden">Số buổi: </span>
              <span>{c.interviewCount}</span>
            </td>
            <td className={`whitespace-nowrap ${cell}`}>
              <span className="text-on-surface-variant lg:hidden">Buổi gần nhất: </span>
              {c.lastInterview ? (
                <Link href={interviewHref(c.lastInterview.id)} className="text-primary-text hover:underline">
                  {vnDateTime(c.lastInterview.startsAt)}
                </Link>
              ) : (
                <span className="text-on-surface-variant">—</span>
              )}
            </td>
            <td className="whitespace-nowrap lg:py-3 lg:text-right">
              <Button size="sm" variant="ghost" aria-label={`Sửa ${c.name}`} onClick={() => onEdit(c)} className="-ml-3 lg:ml-0">
                <Icon name="edit" className="text-title-md" />
                Sửa
              </Button>
              <Button size="sm" variant="ghost" aria-label={`Xóa ${c.name}`} onClick={() => onRemove(c)}>
                <Icon name="delete" className="text-title-md" />
                Xóa
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CandidateDialog({ token, candidate, onClose, onSaved }: { token: string; candidate: Candidate | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: candidate?.name ?? '',
    email: candidate?.email ?? '',
    position: candidate?.position ?? '',
    years: candidate?.yearsExperience?.toString() ?? '',
    skills: candidate?.skills.join(', ') ?? '',
    note: candidate?.note ?? '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const years = form.years === '' ? null : Number(form.years);
  const errors = {
    name: validateName(form.name),
    email: validateEmail(form.email),
    position: form.position.trim() ? undefined : 'Nhập vị trí ứng tuyển',
    years: years === null || (Number.isInteger(years) && years >= 0 && years <= 60) ? undefined : 'Nhập số nguyên từ 0 đến 60',
  };
  const shown: Partial<typeof errors> = submitted ? errors : {};

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.values(errors).some(Boolean)) return;
    const input: CandidateInput = {
      name: form.name.trim(),
      email: form.email.trim(),
      position: form.position.trim(),
      yearsExperience: years,
      skills: [...new Set(form.skills.split(',').map((s) => s.trim()).filter(Boolean))],
      note: form.note.trim(),
    };
    setBusy(true);
    setError(null);
    try {
      await (candidate ? interviewerApi.updateCandidate(token, candidate.id, input) : interviewerApi.createCandidate(token, input));
      onSaved();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      title={candidate ? 'Sửa ứng viên' : 'Thêm ứng viên'}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button type="submit" form="ung-vien-form" loading={busy}>
            Lưu
          </Button>
        </>
      }
    >
      <form id="ung-vien-form" noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-gutter-md">
        <TextField label="Họ tên" value={form.name} maxLength={120} error={shown.name} onChange={(e) => set({ name: e.target.value })} />
        <TextField label="Email" type="email" value={form.email} maxLength={255} error={shown.email} onChange={(e) => set({ email: e.target.value })} />
        <TextField label="Vị trí ứng tuyển" value={form.position} maxLength={120} error={shown.position} onChange={(e) => set({ position: e.target.value })} />
        <TextField label="Số năm kinh nghiệm" type="number" min={0} max={60} value={form.years} error={shown.years} onChange={(e) => set({ years: e.target.value })} />
        <TextField label="Kỹ năng" hint="Cách nhau bằng dấu phẩy" value={form.skills} onChange={(e) => set({ skills: e.target.value })} />
        <TextArea label="Ghi chú nội bộ" rows={3} maxLength={1000} value={form.note} onChange={(e) => set({ note: e.target.value })} />
        {error && <Alert tone="error">{error}</Alert>}
      </form>
    </Dialog>
  );
}

function RemoveDialog({ token, candidate, onClose, onRemoved }: { token: string; candidate: Candidate; onClose: () => void; onRemoved: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await interviewerApi.deleteCandidate(token, candidate.id);
      onRemoved();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      title={`Xóa ${candidate.name}?`}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button variant="danger" loading={busy} onClick={() => void remove()}>
            Xóa hẳn
          </Button>
        </>
      }
    >
      <p>
        {candidate.interviewCount > 0 ? `Hồ sơ và ${candidate.interviewCount} buổi phỏng vấn bị xóa hẳn` : 'Hồ sơ bị xóa hẳn'}, không khôi phục được.
      </p>
      <p className="mt-2">Ứng viên không nhận được thông báo; nếu có buổi sắp tới, bạn cần tự báo cho họ.</p>
      {error && (
        <Alert tone="error" className="mt-gutter-md">
          {error}
        </Alert>
      )}
    </Dialog>
  );
}
