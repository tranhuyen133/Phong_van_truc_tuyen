'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { practiceApi, type SessionSummary } from '@/lib/api';
import { formatDate, formatScore, levelLabel, messageOf, STATUS } from './format';

const LINK = 'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-label text-label-lg';

/** /luyen-tap — danh sách buổi đã luyện, mở lại nhận xét, xóa từng buổi (spec bước 8). */
export function SessionList() {
  return (
    <ProtectedPage>
      {(s) => <List session={s} />}
    </ProtectedPage>
  );
}

function List({ session }: { session: AppSession }) {
  const [items, setItems] = useState<SessionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<SessionSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    practiceApi
      .list(session.token)
      .then((l) => !cancelled && setItems(l))
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [session.token]);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await practiceApi.remove(session.token, toDelete.id);
      setItems((l) => l?.filter((x) => x.id !== toDelete.id) ?? null);
      setToDelete(null);
    } catch (err) {
      setError(messageOf(err));
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Luyện phỏng vấn</h1>
          <p className="font-body text-body-md text-on-surface-variant">Các buổi bạn đã luyện với AI.</p>
        </div>
        <Link href="/luyen-tap/thiet-lap" className={`${LINK} bg-primary text-on-primary`}>
          <Icon name="add" className="text-title-md" />
          Buổi luyện mới
        </Link>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!items ? (
        !error && <Skeleton className="h-64 w-full" />
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center gap-gutter-md p-gutter-xl text-center">
          <Icon name="forum" className="text-display-lg text-primary" />
          <p className="font-body text-body-md text-on-surface-variant">
            Bạn chưa có buổi luyện nào. Một buổi khoảng 15–20 phút, có nhận xét ngay sau đó.
          </p>
          <Link href="/luyen-tap/thiet-lap" className={`${LINK} bg-primary text-on-primary`}>
            Bắt đầu buổi đầu tiên
          </Link>
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-outline">
            {items.map((s) => (
              <SessionRow key={s.id} item={s} onDelete={() => setToDelete(s)} />
            ))}
          </ul>
        </Card>
      )}

      <Dialog
        open={toDelete !== null}
        title="Xóa buổi luyện?"
        onClose={() => setToDelete(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)}>
              Hủy
            </Button>
            <Button variant="danger" loading={deleting} onClick={() => void confirmDelete()}>
              Xóa vĩnh viễn
            </Button>
          </>
        }
      >
        Toàn bộ câu hỏi, câu trả lời và nhận xét của buổi {toDelete?.trackName} sẽ bị xóa và không khôi phục được.
      </Dialog>
    </div>
  );
}

export function SessionRow({ item, onDelete }: { item: SessionSummary; onDelete?: () => void }) {
  const status = STATUS[item.status];
  return (
    <li className="flex flex-col gap-gutter-sm p-gutter-md sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-title text-title-md text-on-surface">{item.trackName}</p>
        <p className="flex flex-wrap items-center gap-2 font-body text-body-sm text-on-surface-variant">
          <span>{levelLabel(item.level)}</span>·<span>{item.mainQuestionCount} câu</span>·
          <span>{formatDate(item.startedAt)}</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        {item.mode === 'CODE' && <Badge tone="primary">Vòng code</Badge>}
        <Badge tone={status.tone}>{status.label}</Badge>
        {item.averageScore !== null && (
          <span className="font-mono text-mono-md text-on-surface">{formatScore(item.averageScore)}/4</span>
        )}
        {item.status === 'COMPLETED' && (
          <Link href={`/luyen-tap/${item.id}/nhan-xet`} className="font-label text-label-lg text-primary-text">
            Xem nhận xét
          </Link>
        )}
        {item.status === 'IN_PROGRESS' && (
          <Link href={`/luyen-tap/${item.id}`} className="font-label text-label-lg text-primary-text">
            Tiếp tục
          </Link>
        )}
        {onDelete && (
          <Button variant="ghost" size="sm" aria-label={`Xóa buổi ${item.trackName}`} onClick={onDelete}>
            <Icon name="delete" className="text-title-md" />
          </Button>
        )}
      </div>
    </li>
  );
}
