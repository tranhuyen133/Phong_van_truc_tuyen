'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { ApiError, twoFactorApi, type PublicUser } from '@/lib/api';
import { validatePasswordRequired } from '@/lib/validation';

/** FR-37: mục "Xác thực 2 lớp" trên trang Tài khoản. Bật ở trang riêng; tắt cần mật khẩu + mã. */
export function TwoFactorSection({ token, user, onChanged }: { token: string; user: PublicUser; onChanged: (user: PublicUser) => void }) {
  const enabled = user.twoFactorEnabled === true;
  const [open, setOpen] = useState(false);

  return (
    <Card className="flex flex-col gap-gutter-md p-gutter-lg">
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-md text-on-surface">Xác thực 2 lớp</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Khi đăng nhập, ngoài mật khẩu cần thêm mã 6 số từ ứng dụng xác thực trên điện thoại.
          </p>
        </div>
        <Badge tone={enabled ? 'success' : 'neutral'}>{enabled ? 'Đang bật' : 'Đang tắt'}</Badge>
      </div>
      {!enabled ? (
        <div>
          <Link
            href="/tai-khoan/2fa"
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 font-label text-label-lg text-on-primary hover:bg-primary-text"
          >
            Bật xác thực 2 lớp
          </Link>
        </div>
      ) : open ? (
        <DisableForm token={token} onCancel={() => setOpen(false)} onDisabled={() => onChanged({ ...user, twoFactorEnabled: false })} />
      ) : (
        <div>
          <Button variant="secondary" onClick={() => setOpen(true)}>
            Tắt xác thực 2 lớp
          </Button>
        </div>
      )}
    </Card>
  );
}

function DisableForm({ token, onCancel, onDisabled }: { token: string; onCancel: () => void; onDisabled: () => void }) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<{ password?: string; code?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const found = { password: validatePasswordRequired(password), code: code.trim() ? undefined : 'Nhập mã xác thực' };
    setErrors(found);
    setApiError(null);
    if (found.password || found.code) return;
    setSubmitting(true);
    try {
      await twoFactorApi.disable(token, { password, code: code.trim() });
      onDisabled();
    } catch (err) {
      setApiError(err instanceof ApiError ? err.messages.join(' ') : 'Không kết nối được máy chủ. Vui lòng thử lại.');
      setSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <PasswordField
          label="Mật khẩu"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <TextField
          label="Mã 6 số hoặc mã dự phòng"
          autoComplete="one-time-code"
          maxLength={20}
          className="font-mono text-mono-md"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          error={errors.code}
        />
      </div>
      {apiError && <Alert tone="error">{apiError}</Alert>}
      <div className="flex flex-wrap gap-gutter-sm">
        <Button type="submit" variant="danger" loading={submitting}>
          Xác nhận tắt
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Hủy
        </Button>
      </div>
    </form>
  );
}
