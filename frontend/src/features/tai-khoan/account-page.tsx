'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { ApiError, authApi, type PublicUser } from '@/lib/api';
import { BillingSection } from '@/features/goi/billing-section';
import { TwoFactorSection } from './two-factor-section';
import { clearToken, getToken, replaceToken } from '@/lib/session';
import { validateName, validateNewPassword, validatePasswordRequired } from '@/lib/validation';

type Notice = { tone: 'success' | 'error'; text: string } | null;

const TOO_MANY = 'Bạn thử quá nhiều lần. Đợi 15 phút rồi thử lại.';

function messageOf(err: unknown): string {
  if (err instanceof ApiError && err.status === 429) return TOO_MANY;
  return err instanceof ApiError ? err.messages.join(' ') : 'Không kết nối được máy chủ. Vui lòng thử lại.';
}

/** /tai-khoan: hồ sơ (sửa họ tên), đổi mật khẩu, vùng nguy hiểm (FR-14, FR-22; spec ho-so-mat-khau). */
export function AccountPage() {
  const router = useRouter();
  const [session, setSession] = useState<{ token: string; user: PublicUser } | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    const t = getToken();
    if (!t) {
      router.replace('/dang-nhap');
      return;
    }
    let cancelled = false;
    authApi
      .me(t)
      .then((u) => {
        if (!cancelled) setSession({ token: t, user: u });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          clearToken();
          router.replace('/dang-nhap');
        } else {
          setNotice({ tone: 'error', text: messageOf(err) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  function logout() {
    clearToken();
    router.replace('/dang-nhap');
  }

  return (
    <AppShell user={session?.user ?? null} token={session?.token} onLogout={logout}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Tài khoản của tôi</h1>
          <p className="font-body text-body-md text-on-surface-variant">Thông tin đăng nhập và quyền với dữ liệu của bạn.</p>
        </div>

        {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

        {!session ? (
          <LoadingCard />
        ) : (
          <>
            <ProfileSection
              token={session.token}
              user={session.user}
              onSaved={(user) => setSession((s) => (s ? { ...s, user } : s))}
            />
            {session.user.role === 'JOB_SEEKER' && <BillingSection token={session.token} />}
            <TwoFactorSection
              token={session.token}
              user={session.user}
              onChanged={(user) => {
                setSession((s) => (s ? { ...s, user } : s));
                setNotice({ tone: 'success', text: 'Đã tắt xác thực 2 lớp.' });
              }}
            />
            <ChangePassword
              token={session.token}
              onTokenChanged={(token) => setSession((s) => (s ? { ...s, token } : s))}
            />
            <DangerZone
              token={session.token}
              onPracticeDeleted={() => setNotice({ tone: 'success', text: 'Đã xóa toàn bộ dữ liệu luyện tập.' })}
              onAccountDeleted={() => {
                clearToken();
                router.replace('/');
              }}
            />
            <div className="md:hidden">
              <Button variant="secondary" size="lg" fullWidth onClick={logout}>
                Đăng xuất
              </Button>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function ProfileSection({ token, user, onSaved }: { token: string; user: PublicUser; onSaved: (user: PublicUser) => void }) {
  const [name, setName] = useState(user.name);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);
  const unchanged = name.trim() === user.name;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const found = validateName(name);
    setError(found);
    setResult(null);
    if (found) return;
    setSaving(true);
    try {
      const updated = await authApi.updateProfile(token, { name: name.trim() });
      setName(updated.name);
      onSaved(updated);
      setResult({ tone: 'success', text: 'Đã lưu hồ sơ.' });
    } catch (err) {
      setResult({ tone: 'error', text: messageOf(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Hồ sơ" description="Mình chỉ lưu họ tên và email của bạn.">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        <div className="grid gap-gutter-md sm:grid-cols-2">
          <TextField
            label="Họ tên"
            autoComplete="name"
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={error}
          />
          <TextField label="Email" type="email" value={user.email} readOnly />
        </div>
        {result && <Alert tone={result.tone}>{result.text}</Alert>}
        <div>
          <Button type="submit" loading={saving} disabled={unchanged || saving}>
            Lưu hồ sơ
          </Button>
        </div>
      </form>
    </Section>
  );
}

function Section({ title, description, children, danger = false }: { title: string; description?: string; children: ReactNode; danger?: boolean }) {
  return (
    <Card className={danger ? 'border-error' : undefined}>
      <div className="border-b border-outline px-gutter-lg py-gutter-md">
        <h2 className={danger ? 'font-title text-title-md text-error' : 'font-title text-title-md text-on-surface'}>{title}</h2>
        {description && <p className="mt-1 font-body text-body-sm text-on-surface-variant">{description}</p>}
      </div>
      <div className="p-gutter-lg">{children}</div>
    </Card>
  );
}

function LoadingCard() {
  return (
    <Card className="flex flex-col gap-gutter-md p-gutter-lg">
      <span className="sr-only">Đang tải thông tin tài khoản…</span>
      <Skeleton className="h-6 w-40" />
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    </Card>
  );
}

function ChangePassword({ token, onTokenChanged }: { token: string; onTokenChanged: (token: string) => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [result, setResult] = useState<Notice>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const found = {
      current: validatePasswordRequired(current),
      next: validateNewPassword(next),
      confirm: confirm === next ? undefined : 'Mật khẩu nhập lại không khớp',
    };
    setErrors(found);
    setResult(null);
    if (found.current || found.next || found.confirm) return;

    setSubmitting(true);
    try {
      const { accessToken } = await authApi.changePassword(token, { currentPassword: current, newPassword: next });
      // Token cũ hết hiệu lực ngay khi đổi: lưu token mới (giữ nơi lưu cũ) và dùng nó cho mọi thao tác sau.
      replaceToken(accessToken);
      onTokenChanged(accessToken);
      setCurrent('');
      setNext('');
      setConfirm('');
      setResult({ tone: 'success', text: 'Đã cập nhật mật khẩu. Các thiết bị khác đã được đăng xuất.' });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setErrors({ current: messageOf(err) });
      } else {
        setResult({ tone: 'error', text: messageOf(err) });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Section title="Đổi mật khẩu">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        <PasswordField
          label="Mật khẩu hiện tại"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          error={errors.current}
        />
        <div className="grid gap-gutter-md sm:grid-cols-2">
          <PasswordField
            label="Mật khẩu mới"
            autoComplete="new-password"
            maxLength={128}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            error={errors.next}
          />
          <PasswordField
            label="Nhập lại mật khẩu mới"
            autoComplete="new-password"
            maxLength={128}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={errors.confirm}
          />
        </div>
        {result && <Alert tone={result.tone}>{result.text}</Alert>}
        <div>
          <Button type="submit" loading={submitting}>
            Cập nhật mật khẩu
          </Button>
        </div>
      </form>
    </Section>
  );
}

function DangerZone({
  token,
  onPracticeDeleted,
  onAccountDeleted,
}: {
  token: string;
  onPracticeDeleted: () => void;
  onAccountDeleted: () => void;
}) {
  const [open, setOpen] = useState<'practice' | 'account' | null>(null);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function close() {
    if (busy) return;
    setOpen(null);
    setPassword('');
    setPasswordError(undefined);
    setError(null);
  }

  async function deletePractice() {
    setBusy(true);
    setError(null);
    try {
      await authApi.deletePracticeData(token);
      setBusy(false);
      setOpen(null);
      onPracticeDeleted();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  async function deleteAccount(e?: FormEvent) {
    e?.preventDefault();
    const found = validatePasswordRequired(password);
    setPasswordError(found);
    setError(null);
    if (found) return;
    setBusy(true);
    try {
      await authApi.deleteAccount(token, { password });
      onAccountDeleted();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <Section title="Vùng nguy hiểm" description="Các thao tác dưới đây không hoàn tác được." danger>
      <div className="flex flex-col divide-y divide-outline">
        <div className="flex flex-col gap-3 pb-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-label text-label-lg text-on-surface">Xóa toàn bộ dữ liệu luyện tập</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Xóa mọi buổi luyện, câu trả lời và nhận xét. Tài khoản vẫn giữ lại.
            </p>
          </div>
          <Button variant="secondary" className="shrink-0" onClick={() => setOpen('practice')}>
            Xóa dữ liệu luyện tập
          </Button>
        </div>
        <div className="flex flex-col gap-3 pt-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-label text-label-lg text-on-surface">Xóa tài khoản</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Xóa vĩnh viễn tài khoản cùng toàn bộ dữ liệu luyện tập của bạn.
            </p>
          </div>
          <Button variant="danger" className="shrink-0" onClick={() => setOpen('account')}>
            Xóa tài khoản
          </Button>
        </div>
      </div>

      <Dialog
        open={open === 'practice'}
        title="Xóa toàn bộ dữ liệu luyện tập?"
        onClose={close}
        actions={
          <>
            <Button variant="secondary" onClick={close} disabled={busy}>
              Hủy
            </Button>
            <Button variant="danger" onClick={deletePractice} loading={busy}>
              Xóa vĩnh viễn
            </Button>
          </>
        }
      >
        <p>Mọi buổi luyện, câu trả lời và nhận xét sẽ bị xóa và không khôi phục được.</p>
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Dialog>

      <Dialog
        open={open === 'account'}
        title="Xóa tài khoản?"
        onClose={close}
        actions={
          <>
            <Button variant="secondary" onClick={close} disabled={busy}>
              Hủy
            </Button>
            <Button variant="danger" onClick={() => deleteAccount()} loading={busy}>
              Xóa vĩnh viễn
            </Button>
          </>
        }
      >
        <form noValidate onSubmit={deleteAccount} className="flex flex-col gap-3">
          <p>Tài khoản và toàn bộ dữ liệu luyện tập sẽ bị xóa vĩnh viễn. Nhập mật khẩu để xác nhận đây là bạn.</p>
          <PasswordField
            label="Nhập mật khẩu để xác nhận"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={passwordError}
          />
          {error && <Alert tone="error">{error}</Alert>}
        </form>
      </Dialog>
    </Section>
  );
}
