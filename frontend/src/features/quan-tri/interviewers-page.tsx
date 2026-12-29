'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { TextField } from '@/components/ui/text-field';
import { adminApi, type Interviewer } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';

type Pending = { kind: 'grant'; email: string } | { kind: 'revoke'; person: Interviewer };

/** /quan-tri/phong-van-vien (spec khong-gian-phong-van-vien, giai đoạn 1): cấp và thu hồi vai trò. Chỉ ADMIN. */
export function InterviewersPage() {
  return <ProtectedPage role="ADMIN">{(s) => <InterviewersView token={s.token} />}</ProtectedPage>;
}

export function InterviewersView({ token }: { token: string }) {
  const [people, setPeople] = useState<Interviewer[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .interviewers(token)
      .then((r) => !cancelled && setPeople(r))
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token]);

  function submit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setEmailError('Email không hợp lệ.');
      return;
    }
    setEmailError(undefined);
    setPending({ kind: 'grant', email: value });
  }

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    try {
      if (pending.kind === 'grant') {
        const person = await adminApi.grantInterviewer(token, pending.email);
        setPeople((list) => [...(list ?? []).filter((x) => x.id !== person.id), person].sort((a, b) => a.name.localeCompare(b.name, 'vi')));
        setEmail('');
        setNotice({ tone: 'success', text: `${person.name} đã là phỏng vấn viên.` });
      } else {
        await adminApi.revokeInterviewer(token, pending.person.id);
        setPeople((list) => (list ?? []).filter((x) => x.id !== pending.person.id));
        setNotice({ tone: 'success', text: `Đã thu hồi vai trò của ${pending.person.name}.` });
      }
    } catch (e) {
      setNotice({ tone: 'error', text: messageOf(e) });
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">Phỏng vấn viên</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Người có vai trò này xem và soạn ngân hàng câu hỏi, gồm cả đáp án và test ẩn. Mỗi lần cấp hay thu hồi đều ghi vào nhật ký.
        </p>
      </header>

      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

      <Card>
        <form noValidate onSubmit={submit} className="flex flex-col gap-gutter-md p-gutter-lg sm:flex-row sm:items-start">
          <div className="flex-1">
            <TextField
              label="Email tài khoản"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={emailError}
              hint="Người này phải đăng ký và xác minh email trước."
            />
          </div>
          <Button type="submit" className="sm:mt-7">
            Cấp vai trò
          </Button>
        </form>
      </Card>

      {loadError ? (
        <Alert tone="error">{loadError}</Alert>
      ) : !people ? (
        <div aria-label="Đang tải">
          <Skeleton className="h-24 w-full" />
        </div>
      ) : people.length === 0 ? (
        <EmptyState icon="group" title="Chưa có phỏng vấn viên">
          Nhập email ở trên để cấp vai trò cho người đầu tiên.
        </EmptyState>
      ) : (
        <Card>
          <ul aria-label="Danh sách phỏng vấn viên">
            {people.map((x) => (
              <li
                key={x.id}
                className="flex items-center justify-between gap-gutter-md border-b border-outline px-gutter-lg py-gutter-md last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="truncate font-label text-label-lg text-on-surface">{x.name}</p>
                  <p className="truncate font-body text-body-sm text-on-surface-variant">{x.emailMasked}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Thu hồi ${x.name}`}
                  onClick={() => {
                    setNotice(null);
                    setPending({ kind: 'revoke', person: x });
                  }}
                >
                  Thu hồi
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Dialog
        open={pending !== null}
        title={pending?.kind === 'revoke' ? 'Thu hồi vai trò phỏng vấn viên?' : 'Cấp vai trò phỏng vấn viên?'}
        onClose={() => setPending(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={busy}>
              Hủy
            </Button>
            <Button onClick={() => void confirm()} loading={busy}>
              {pending?.kind === 'revoke' ? 'Xác nhận thu hồi' : 'Xác nhận cấp'}
            </Button>
          </>
        }
      >
        {pending?.kind === 'revoke' ? (
          <p>{pending.person.name} sẽ trở lại là người tìm việc và mất quyền xem ngân hàng câu hỏi ngay. Tài khoản và dữ liệu giữ nguyên.</p>
        ) : (
          <p>
            {pending?.kind === 'grant' && <strong>{pending.email}</strong>} sẽ xem được cả đáp án và test ẩn. Trong lúc là phỏng vấn viên,
            tài khoản này không luyện tập được; dữ liệu luyện cũ còn nguyên và mở lại khi thu hồi.
          </p>
        )}
      </Dialog>
    </div>
  );
}
