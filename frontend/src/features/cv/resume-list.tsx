'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ChangeEvent, type DragEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { SCORE_LABELS, scoreLevel } from '@/components/ui/score-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, resumeApi, savedJobApi, type ResumeSummary, type SavedJob } from '@/lib/api';
import { vnDate } from '../goi/format';
import { formatScore, messageOf } from '../luyen-tap/format';
import { CvSteps } from './cv-steps';
import { jobLabel } from './saved-job-select';
import { SavedJobs } from './saved-jobs';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Trang chấm của một CV, kèm JD chọn sẵn nếu có. */
export function feedbackHref(resumeId: string, jobId?: string): string {
  return `/cv/${encodeURIComponent(resumeId)}/gop-y${jobId ? `?jd=${encodeURIComponent(jobId)}` : ''}`;
}

/** Trang /cv (FR-38, màn 16; spec cv-day-du GĐ 1): tải CV, danh sách CV, JD đã lưu. */
export function ResumesPage() {
  return <ProtectedPage>{(s) => <ResumeList token={s.token} />}</ProtectedPage>;
}

export function ResumeList({ token }: { token: string }) {
  const router = useRouter();
  const [items, setItems] = useState<ResumeSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [jobs, setJobs] = useState<SavedJob[] | null>(null);
  const [jobsError, setJobsError] = useState<string | null>(null);
  /** File đang chờ người dùng đồng ý gửi tới AI (D8). */
  const [pending, setPending] = useState<File | null>(null);
  const [toDelete, setToDelete] = useState<ResumeSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  /** Lỗi khi gắn JD hoặc xóa CV, hiện ngay trên danh sách. */
  const [listError, setListError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    resumeApi
      .list(token)
      .then((r) => !cancelled && setItems(r))
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    savedJobApi
      .list(token)
      .then((r) => !cancelled && setJobs(r))
      .catch((e: unknown) => !cancelled && setJobsError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function send(file: File) {
    setUploading(true);
    setError(null);
    try {
      const created = await resumeApi.upload(token, file);
      router.push(`/cv/${created.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'RESUME_CONSENT_REQUIRED') {
        setPending(file);
        return;
      }
      setError(messageOf(e));
    } finally {
      setUploading(false);
    }
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Chọn lại cùng file vẫn chạy onChange.
    e.target.value = '';
    if (file) check(file);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && !uploading) check(file);
  }

  /** Dùng chung cho chọn file và kéo thả (kéo thả không qua bộ lọc loại file của trình duyệt). */
  function check(file: File) {
    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setError('Chỉ nhận file PDF hoặc DOCX.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('File quá 5 MB. Bạn xuất lại CV nhẹ hơn (bỏ ảnh lớn) rồi thử lại nhé.');
      return;
    }
    void send(file);
  }

  async function attach(resume: ResumeSummary, jobId: string) {
    setListError(null);
    try {
      const { savedJob } = await resumeApi.save(token, resume.id, { savedJobId: jobId || null });
      setItems((cur) => cur?.map((r) => (r.id === resume.id ? { ...r, savedJob } : r)) ?? cur);
    } catch (e) {
      setListError(messageOf(e));
    }
  }

  /** JD vừa thêm hoặc sửa: cập nhật cột JD và nhãn trên các CV đang gắn. */
  function onJobSaved(job: SavedJob) {
    setJobs((cur) => (cur?.some((j) => j.id === job.id) ? cur.map((j) => (j.id === job.id ? job : j)) : [job, ...(cur ?? [])]));
    setItems((cur) => cur?.map((r) => (r.savedJob?.id === job.id ? { ...r, savedJob: job } : r)) ?? cur);
  }

  function onJobRemoved(jobId: string) {
    setJobs((cur) => cur?.filter((j) => j.id !== jobId) ?? cur);
    setItems((cur) => cur?.map((r) => (r.savedJob?.id === jobId ? { ...r, savedJob: null } : r)) ?? cur);
  }

  /** CV để đối chiếu với một JD: CV đang gắn JD đó, không có thì CV mới nhất. */
  function compareHref(jobId: string): string | null {
    const cv = items?.find((r) => r.savedJob?.id === jobId) ?? items?.[0];
    return cv ? feedbackHref(cv.id, jobId) : null;
  }

  async function agree() {
    const file = pending;
    setPending(null);
    if (!file) return;
    try {
      await resumeApi.consent(token);
    } catch (e) {
      setError(messageOf(e));
      return;
    }
    await send(file);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await resumeApi.remove(token, toDelete.id);
      setItems((cur) => cur?.filter((r) => r.id !== toDelete.id) ?? cur);
      setToDelete(null);
    } catch (e) {
      setListError(messageOf(e));
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-2">
        <h1 className="font-headline text-headline-lg text-on-surface">CV của tôi</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Tải CV lên để AI đọc và tách thành mục. Bạn kiểm tra, sửa rồi lưu; sau này AI dùng CV để hỏi sát với bạn hơn.
        </p>
        <Link
          href="/cv/thu-xin-viec"
          className="inline-flex h-10 w-fit items-center gap-2 rounded-md border border-outline px-4 font-label text-label-lg text-on-surface hover:bg-surface-container"
        >
          <Icon name="edit_note" className="text-title-md" />
          Viết thư xin việc
        </Link>
      </header>

      <div className="grid gap-gutter-lg lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-gutter-lg lg:col-span-2">
          {/* Thẻ section thường, không dùng Card: cần viền đứt và đổi nền khi kéo file vào. */}
          <section
            aria-label="Tải CV lên"
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              'flex flex-col items-center gap-gutter-md rounded-lg border-2 border-dashed border-primary p-gutter-xl text-center',
              dragging ? 'bg-primary-container' : 'bg-surface-container',
            )}
          >
            <Icon name="cloud_upload" className="text-display-lg text-primary" />
            <p className="font-title text-title-md text-on-surface">Kéo CV vào đây hoặc bấm để chọn: PDF, DOCX, tối đa 5 MB</p>
            <p className="max-w-md font-body text-body-sm text-on-surface-variant">
              Không lưu file gốc: hệ thống chỉ giữ chữ trong CV. Email và số điện thoại được ẩn trước khi gửi AI, chỉ lưu riêng ở
              thẻ liên hệ của bạn. CV dạng ảnh chụp chưa đọc được.
            </p>
            {/* Nhãn đóng vai nút: bấm mở hộp chọn file; viền focus hiện khi đi bằng bàn phím. */}
            <label
              className={cn(
                'inline-flex h-11 cursor-pointer items-center gap-2 rounded-md bg-primary px-6 font-label text-label-lg text-on-primary',
                'hover:bg-primary-text focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary',
                uploading && 'pointer-events-none opacity-60',
              )}
            >
              <input
                type="file"
                accept=".pdf,.docx"
                aria-label="Chọn file CV (PDF hoặc DOCX, tối đa 5 MB)"
                className="sr-only"
                onChange={onPick}
                disabled={uploading}
              />
              <Icon name={uploading ? 'progress_activity' : 'folder_open'} className={cn('text-title-md', uploading && 'animate-spin')} />
              <span aria-hidden="true">{uploading ? 'Đang đọc CV…' : 'Chọn tệp từ máy'}</span>
            </label>
            {uploading && (
              <div className="flex w-full flex-col gap-2">
                <CvSteps current={1} />
                <p role="status" className="font-body text-body-sm text-on-surface-variant">
                  Đang đọc CV và nhờ AI tách mục, thường mất vài giây…
                </p>
              </div>
            )}
            {error && (
              <Alert tone="error" className="w-full text-left">
                {error}
              </Alert>
            )}
          </section>

          <section aria-labelledby="cv-da-tai" className="flex flex-col gap-gutter-md">
            <h2 id="cv-da-tai" className="font-title text-title-md text-on-surface">
              CV đã tải
            </h2>
            {listError && <Alert tone="error">{listError}</Alert>}
            {loadError ? (
              <Alert tone="error">{loadError}</Alert>
            ) : !items ? (
              <Skeleton className="h-24" />
            ) : items.length === 0 ? (
              <EmptyState icon="description">Bạn chưa có CV nào. Tải một CV lên để bắt đầu.</EmptyState>
            ) : (
              <ul aria-label="CV đã tải" className="flex flex-col gap-gutter-sm">
                {items.map((r) => (
                  <li key={r.id}>
                    <Card className="flex flex-col gap-gutter-md p-gutter-lg">
                      <div className="flex min-w-0 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/cv/${r.id}`} className="min-w-0 break-words font-title text-title-md text-primary-text hover:underline">
                            {r.title}
                          </Link>
                          <Badge tone={r.confirmedAt ? 'success' : 'accent'}>{r.confirmedAt ? 'Đã lưu' : 'Chưa kiểm tra'}</Badge>
                          {r.latestScore !== null && (
                            <Badge tone={SCORE_LABELS[scoreLevel(r.latestScore)].tone}>{`Điểm ${formatScore(r.latestScore)}/4`}</Badge>
                          )}
                          {/* Tên JD có thể dài: cho xuống dòng, không đẩy trang cuộn ngang. */}
                          <span
                            className={cn(
                              'break-words rounded-sm px-2 py-1 font-label text-label-sm',
                              r.savedJob ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-low text-on-surface-variant',
                            )}
                          >
                            {r.savedJob ? `JD: ${jobLabel(r.savedJob)}` : 'Chưa gắn JD'}
                          </span>
                        </div>
                        <span className="font-body text-body-sm text-on-surface-variant">Cập nhật {vnDate(r.updatedAt)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-outline pt-gutter-md">
                        <Link
                          href={feedbackHref(r.id, r.savedJob?.id)}
                          aria-label={`${r.latestScore === null ? 'Chấm' : 'Chấm lại'} ${r.title}`}
                          className="inline-flex h-8 items-center gap-1 rounded-sm bg-primary px-3 font-label text-label-sm text-on-primary hover:bg-primary-text"
                        >
                          <Icon name="fact_check" className="text-title-md" />
                          {r.latestScore === null ? 'Chấm' : 'Chấm lại'}
                        </Link>
                        <Link
                          href={`/cv/${r.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-sm border border-outline px-3 font-label text-label-sm text-on-surface hover:bg-surface-container-low"
                        >
                          <Icon name="edit" className="text-title-md" />
                          {r.confirmedAt ? 'Sửa' : 'Kiểm tra'}
                        </Link>
                        {jobs && jobs.length > 0 && (
                          <select
                            aria-label={`JD gắn với ${r.title}`}
                            value={r.savedJob?.id ?? ''}
                            onChange={(e) => void attach(r, e.target.value)}
                            className="h-8 w-44 rounded-sm border border-outline bg-surface-container px-2 font-label text-label-sm text-on-surface focus:border-primary focus:outline-none"
                          >
                            <option value="">Chưa gắn JD</option>
                            {jobs.map((j) => (
                              <option key={j.id} value={j.id}>
                                {jobLabel(j)}
                              </option>
                            ))}
                          </select>
                        )}
                        <Button size="sm" variant="ghost" aria-label={`Xóa ${r.title}`} onClick={() => setToDelete(r)}>
                          <Icon name="delete" />
                        </Button>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <SavedJobs
          token={token}
          jobs={jobs}
          error={jobsError}
          countOf={(id) => items?.filter((r) => r.savedJob?.id === id).length ?? 0}
          compareHref={compareHref}
          onSaved={onJobSaved}
          onRemoved={onJobRemoved}
        />
      </div>

      <Dialog
        open={pending !== null}
        title="Cho phép gửi CV tới AI?"
        onClose={() => setPending(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPending(null)}>
              Để sau
            </Button>
            <Button onClick={() => void agree()}>Đồng ý và tải lên</Button>
          </>
        }
      >
        <p>
          Chữ trong CV được gửi tới nhà cung cấp AI để tách thành mục; email và số điện thoại được ẩn trước, chỉ lưu riêng ở
          thẻ liên hệ để bạn xem và sửa. Hệ thống không lưu file gốc, CV tự xóa sau 180 ngày không sửa, và bạn xóa được bất cứ lúc nào.
        </p>
      </Dialog>

      <Dialog
        open={toDelete !== null}
        title="Xóa CV này?"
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
        <p>&quot;{toDelete?.title}&quot; sẽ bị xóa hẳn, không khôi phục được.</p>
      </Dialog>
    </div>
  );
}
