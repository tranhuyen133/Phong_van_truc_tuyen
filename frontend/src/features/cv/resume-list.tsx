'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ChangeEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, resumeApi, type ResumeSummary } from '@/lib/api';
import { vnDate } from '../goi/format';
import { messageOf } from '../luyen-tap/format';

export const MAX_FILE_BYTES = 2 * 1024 * 1024;

/** Trang /cv (FR-38, màn 16 phần giữ lại): tải CV, danh sách CV, xóa. */
export function ResumesPage() {
  return <ProtectedPage>{(s) => <ResumeList token={s.token} />}</ProtectedPage>;
}

export function ResumeList({ token }: { token: string }) {
  const router = useRouter();
  const [items, setItems] = useState<ResumeSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  /** File đang chờ người dùng đồng ý gửi tới AI (D8). */
  const [pending, setPending] = useState<File | null>(null);
  const [toDelete, setToDelete] = useState<ResumeSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    resumeApi
      .list(token)
      .then((r) => !cancelled && setItems(r))
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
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
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError('File quá 2 MB. Bạn xuất lại CV nhẹ hơn (bỏ ảnh lớn) rồi thử lại nhé.');
      return;
    }
    void send(file);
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
      setError(messageOf(e));
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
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

      <Card className="flex flex-col items-center gap-gutter-md border-dashed border-primary p-gutter-xl text-center">
        <Icon name="upload_file" className="text-display-lg text-primary" />
        <p className="font-title text-title-md text-on-surface">PDF hoặc DOCX, tối đa 2 MB</p>
        <p className="max-w-md font-body text-body-sm text-on-surface-variant">
          Không lưu file gốc: hệ thống chỉ giữ chữ trong CV. Email và số điện thoại được ẩn trước khi gửi AI. CV dạng ảnh chụp
          chưa đọc được.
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
            aria-label="Chọn file CV (PDF hoặc DOCX, tối đa 2 MB)"
            className="sr-only"
            onChange={onPick}
            disabled={uploading}
          />
          <Icon name={uploading ? 'progress_activity' : 'folder_open'} className={cn('text-title-md', uploading && 'animate-spin')} />
          <span aria-hidden="true">{uploading ? 'Đang đọc CV…' : 'Chọn file CV'}</span>
        </label>
        {uploading && (
          <p role="status" className="font-body text-body-sm text-on-surface-variant">
            Đang đọc CV và nhờ AI tách mục, thường mất vài giây…
          </p>
        )}
        {error && (
          <Alert tone="error" className="w-full text-left">
            {error}
          </Alert>
        )}
      </Card>

      <section aria-labelledby="cv-da-tai" className="flex flex-col gap-gutter-md">
        <h2 id="cv-da-tai" className="font-title text-title-md text-on-surface">
          CV đã tải
        </h2>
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
                <Card className="flex flex-wrap items-center justify-between gap-gutter-sm p-gutter-md">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/cv/${r.id}`} className="truncate font-title text-title-md text-primary-text hover:underline">
                        {r.title}
                      </Link>
                      <Badge tone={r.confirmedAt ? 'success' : 'accent'}>{r.confirmedAt ? 'Đã lưu' : 'Chưa kiểm tra'}</Badge>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant">Cập nhật {vnDate(r.updatedAt)}</span>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/cv/${r.id}`}
                      className="inline-flex h-8 items-center rounded-sm border border-outline px-3 font-label text-label-sm text-on-surface"
                    >
                      {r.confirmedAt ? 'Sửa' : 'Kiểm tra'}
                    </Link>
                    <Link
                      href={`/cv/${r.id}/gop-y`}
                      aria-label={`Góp ý ${r.title}`}
                      className="inline-flex h-8 items-center gap-1 rounded-sm border border-outline px-3 font-label text-label-sm text-on-surface"
                    >
                      <Icon name="rate_review" className="text-title-md" />
                      Góp ý
                    </Link>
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
          Chữ trong CV được gửi tới nhà cung cấp AI để tách thành mục; email và số điện thoại được ẩn trước. Hệ thống không
          lưu file gốc, CV tự xóa sau 180 ngày không sửa, và bạn xóa được bất cứ lúc nào.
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
