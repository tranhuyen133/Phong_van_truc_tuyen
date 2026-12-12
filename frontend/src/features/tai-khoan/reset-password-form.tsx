'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PasswordStrength } from '@/components/ui/password-strength';
import { PasswordField } from '@/components/ui/text-field';
import { ApiError, authApi } from '@/lib/api';
import { validateNewPassword } from '@/lib/validation';
import { StatusCard } from './status-card';

interface Errors {
  password?: string;
  confirm?: string;
}

const primaryLink =
  'inline-flex h-11 items-center justify-center rounded-md bg-primary px-6 font-label text-label-lg text-on-primary hover:bg-primary-text';

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Giữ token trong bộ nhớ trang, rồi xóa khỏi thanh địa chỉ.
  const [token] = useState(() => searchParams.get('token'));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'form' | 'done' | 'expired'>(token ? 'form' : 'expired');

  useEffect(() => {
    if (token) router.replace('/dat-lai-mat-khau');
  }, [router, token]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting || !token) return;
    const found: Errors = {
      password: validateNewPassword(password),
      confirm: confirm === password ? undefined : 'Mật khẩu nhập lại không khớp',
    };
    setErrors(found);
    setApiError(null);
    if (found.password || found.confirm) return;

    setSubmitting(true);
    try {
      await authApi.resetPassword({ token, password });
      setStatus('done');
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 410)) setStatus('expired');
      else setApiError(err instanceof ApiError ? err.messages.join(' ') : 'Không kết nối được máy chủ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  if (status === 'expired') {
    return (
      <StatusCard
        icon="link_off"
        tone="error"
        badge={{ tone: 'error', text: 'Hết hạn' }}
        title="Link đã hết hạn hoặc đã được dùng"
        footer={
          <Link href="/quen-mat-khau" className={primaryLink}>
            Gửi link mới
          </Link>
        }
      >
        <p>Vì an toàn, mỗi link đặt lại mật khẩu chỉ dùng được một lần và có thời hạn. Hãy yêu cầu một link mới.</p>
      </StatusCard>
    );
  }

  if (status === 'done') {
    return (
      <StatusCard
        icon="check_circle"
        tone="success"
        badge={{ tone: 'success', text: 'Thành công' }}
        title="Đổi mật khẩu thành công"
        footer={
          <Link href="/dang-nhap" className={primaryLink}>
            Đăng nhập
          </Link>
        }
      >
        <p>Bạn có thể đăng nhập bằng mật khẩu mới.</p>
      </StatusCard>
    );
  }

  return (
    <Card className="flex flex-col gap-gutter-md p-gutter-lg sm:p-gutter-xl">
      <span className="flex size-12 items-center justify-center rounded-md border border-outline bg-primary-container text-primary-text">
        <Icon name="key" className="text-headline-md" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">Đặt lại mật khẩu</h1>
        <p className="font-body text-body-md text-on-surface-variant">Chọn mật khẩu mới cho tài khoản của bạn.</p>
      </div>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        <div>
          <PasswordField
            label="Mật khẩu mới"
            autoComplete="new-password"
            maxLength={128}
            hint="Ít nhất 8 ký tự"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <PasswordStrength value={password} />
        </div>
        <PasswordField
          label="Nhập lại mật khẩu"
          autoComplete="new-password"
          maxLength={128}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        {apiError && <Alert tone="error">{apiError}</Alert>}
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Đặt lại mật khẩu
        </Button>
      </form>
    </Card>
  );
}
