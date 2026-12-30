'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { savedJobApi, type SavedJob } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';

const MAX_JD = 5000;
const FORM_ID = 'form-jd';

export interface SavedJobsProps {
  token: string;
  /** null = đang tải. */
  jobs: SavedJob[] | null;
  error: string | null;
  /** Số CV đang gắn JD này. */
  countOf: (jobId: string) => number;
  /** Trang chấm của CV sẽ đối chiếu; null = chưa có CV nào. */
  compareHref: (jobId: string) => string | null;
  onSaved: (job: SavedJob) => void;
  onRemoved: (jobId: string) => void;
}

/** Cột "Mô tả công việc đã lưu" ở /cv (spec cv-day-du, GĐ 1). */
export function SavedJobs({ token, jobs, error, countOf, compareHref, onSaved, onRemoved }: SavedJobsProps) {
  const [editing, setEditing] = useState<SavedJob | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<SavedJob | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await savedJobApi.remove(token, toDelete.id);
      onRemoved(toDelete.id);
    } catch (e) {
      setDeleteError(messageOf(e));
    } finally {
      setToDelete(null);
      setDeleting(false);
    }
  }

  return (
    <Card aria-labelledby="jd-da-luu" className="flex flex-col self-start p-gutter-lg">
      <header className="flex items-start justify-between gap-gutter-sm border-b border-outline pb-gutter-md">
        <div>
          <h2 id="jd-da-luu" className="font-title text-title-md text-on-surface">
            Mô tả công việc đã lưu
          </h2>
          {jobs && <p className="font-body text-body-sm text-on-surface-variant">{jobs.length}/10 JD</p>}
        </div>
        {jobs && (
          <Button size="sm" variant="accent" className="shrink-0" onClick={() => setEditing('new')}>
            <Icon name="add" className="text-title-md" />
            Thêm JD
          </Button>
        )}
      </header>

      {(error ?? deleteError) && (
        <Alert tone="error" className="mt-gutter-md">
          {error ?? deleteError}
        </Alert>
      )}
      {!jobs && !error && <Skeleton className="mt-gutter-md h-24" />}
      {jobs?.length === 0 && (
        <p className="pt-gutter-md font-body text-body-sm text-on-surface-variant">
          Lưu mô tả công việc bạn muốn ứng tuyển để dùng lại khi chấm CV và khi luyện phỏng vấn.
        </p>
      )}
      {jobs && jobs.length > 0 && (
        <ul aria-label="JD đã lưu" className="divide-y divide-outline">
          {jobs.map((j) => {
            const href = compareHref(j.id);
            const n = countOf(j.id);
            return (
              <li key={j.id} className="flex flex-col gap-1 py-gutter-md last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 break-words font-label text-label-lg text-on-surface">{j.title}</p>
                  <div className="-mr-2 flex shrink-0">
                    <Button size="sm" variant="ghost" aria-label={`Sửa ${j.title}`} onClick={() => setEditing(j)}>
                      <Icon name="edit" />
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`Xóa ${j.title}`} onClick={() => setToDelete(j)}>
                      <Icon name="delete" />
                    </Button>
                  </div>
                </div>
                {j.company && <p className="break-words font-mono text-mono-sm text-primary-text">{j.company}</p>}
                <p className="line-clamp-2 break-words font-body text-body-sm text-on-surface-variant">{j.jdText}</p>
                <div className="flex items-center justify-between gap-2 pt-1 font-body text-body-sm text-on-surface-variant">
                  <span>{n > 0 ? `Đã gắn ${n} CV` : 'Chưa gắn CV'}</span>
                  {href && (
                    <Link
                      href={href}
                      aria-label={`Đối chiếu CV với ${j.title}`}
                      className="font-label text-label-sm text-primary-text hover:underline"
                    >
                      Đối chiếu CV
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <JobDialog
          token={token}
          job={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(job) => {
            onSaved(job);
            setEditing(null);
          }}
        />
      )}

      <Dialog
        open={toDelete !== null}
        title="Xóa mô tả công việc này?"
        onClose={() => setToDelete(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)}>
              Hủy
            </Button>
            <Button variant="danger" loading={deleting} onClick={() => void confirmDelete()}>
              Xóa
            </Button>
          </>
        }
      >
        <p>&quot;{toDelete?.title}&quot; sẽ bị xóa hẳn. CV đang gắn vẫn còn, trở về chưa gắn JD.</p>
      </Dialog>
    </Card>
  );
}

/** Hộp thoại thêm (job = null) hoặc sửa JD. */
function JobDialog({ token, job, onClose, onSaved }: { token: string; job: SavedJob | null; onClose: () => void; onSaved: (j: SavedJob) => void }) {
  const [title, setTitle] = useState(job?.title ?? '');
  const [company, setCompany] = useState(job?.company ?? '');
  const [jdText, setJdText] = useState(job?.jdText ?? '');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleError = tried && !title.trim() ? 'Nhập tên vị trí.' : undefined;
  const jdError = tried && !jdText.trim() ? 'Dán mô tả công việc.' : undefined;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    const input = { title: title.trim(), company: company.trim(), jdText: jdText.trim() };
    if (!input.title || !input.jdText) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(job ? await savedJobApi.update(token, job.id, input) : await savedJobApi.create(token, input));
    } catch (err) {
      setError(messageOf(err));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      title={job ? 'Sửa mô tả công việc' : 'Thêm mô tả công việc'}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form={FORM_ID} loading={saving}>
            Lưu JD
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={(e) => void submit(e)} className="flex flex-col gap-gutter-md" noValidate>
        <TextField label="Tên vị trí" value={title} maxLength={120} error={titleError} onChange={(e) => setTitle(e.target.value)} />
        <TextField label="Công ty (không bắt buộc)" value={company} maxLength={120} onChange={(e) => setCompany(e.target.value)} />
        <TextArea label="Mô tả công việc" rows={8} value={jdText} maxLength={MAX_JD} error={jdError} onChange={(e) => setJdText(e.target.value)} />
        {error && <Alert tone="error">{error}</Alert>}
      </form>
    </Dialog>
  );
}
