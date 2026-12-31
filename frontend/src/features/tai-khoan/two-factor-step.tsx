'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { ApiError, authApi, type AuthResult } from '@/lib/api';

const PERIOD_SEC = 30;
export const SIX_DIGITS_ERROR = 'Mã gồm 6 chữ số';

/** Số giây tới lúc mã trong ứng dụng đổi (chu kỳ 30 giây tính từ 0 giờ UTC 1/1/1970, giống ứng dụng xác thực). */
export function secondsLeft(nowMs: number): number {
  return PERIOD_SEC - (Math.floor(nowMs / 1000) % PERIOD_SEC);
}

/** Bỏ khoảng trắng; đúng 6 chữ số thì trả mã, không thì null. */
export function cleanSixDigits(value: string): string | null {
  const v = value.replace(/\s/g, '');
  return /^\d{6}$/.test(v) ? v : null;
}

/**
 * FR-37 màn 7: bước 2 của đăng nhập. Vé chờ 2FA chỉ nằm trong bộ nhớ của form (không vào URL hay storage):
 * tải lại trang thì đăng nhập lại từ đầu.
 */
export function TwoFactorStep({
  ticket,
  email,
  onDone,
  onBack,
}: {
  ticket: string;
  email: string;
  onDone: (result: AuthResult) => void;
  onBack: () => void;
}) {
  const [useBackup, setUseBackup] = useState(false);
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [left, setLeft] = useState(() => secondsLeft(Date.now()));

  useEffect(() => {
    const id = setInterval(() => setLeft(secondsLeft(Date.now())), 1000);
    return () => clearInterval(id);
  }, []);

  function switchMode() {
    setUseBackup((v) => !v);
    setCode('');
    setFieldError(undefined);
    setApiError(null);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setApiError(null);
    const six = useBackup ? null : cleanSixDigits(code);
    const backup = code.trim();
    const problem = useBackup ? (backup ? undefined : 'Nhập mã dự phòng') : six ? undefined : SIX_DIGITS_ERROR;
    setFieldError(problem);
    if (problem) return;

    setSubmitting(true);
    try {
      const result = await authApi.loginTwoFactor(useBackup ? { ticket, backupCode: backup } : { ticket, code: six ?? '' });
      onDone(result);
    } catch (err) {
      setApiError(err instanceof ApiError ? err.messages.join(' ') : 'Không kết nối được máy chủ. Vui lòng thử lại.');
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col items-center gap-gutter-sm text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-primary-container text-primary-text">
          <Icon name="verified_user" className="text-headline-md" />
        </span>
        <h2 className="font-headline text-headline-lg text-on-surface">Nhập mã xác thực 2 lớp</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          {useBackup ? 'Nhập một mã dự phòng bạn đã lưu khi bật xác thực 2 lớp' : 'Mở ứng dụng xác thực và nhập mã 6 số'} để hoàn tất
          đăng nhập cho <span className="text-on-surface">{email}</span>.
        </p>
      </div>

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        {useBackup ? (
          <TextField
            key="backup"
            label="Mã dự phòng"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={20}
            placeholder="XXXX-XXXX"
            className="font-mono text-mono-md"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            error={fieldError}
            invalid={apiError !== null}
          />
        ) : (
          <>
            <TextField
              key="totp"
              label="Mã 6 số từ ứng dụng xác thực"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              placeholder="123456"
              className="text-center font-mono text-mono-md"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              error={fieldError}
              invalid={apiError !== null}
            />
            <p className="flex items-center gap-2 font-body text-body-sm text-on-surface-variant" aria-live="off">
              <Icon name="timer" className="text-label-lg" />
              Mã hiện tại đổi sau {left} giây
            </p>
          </>
        )}
        {apiError && <Alert tone="error">{apiError}</Alert>}
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Xác nhận
        </Button>
      </form>

      <div className="flex flex-col items-center gap-gutter-sm border-t border-outline pt-gutter-md">
        <Button variant="ghost" size="sm" onClick={switchMode}>
          <Icon name={useBackup ? 'smartphone' : 'key'} className="text-label-lg" />
          {useBackup ? 'Dùng mã từ ứng dụng' : 'Dùng mã dự phòng'}
        </Button>
        <Button variant="ghost" size="sm" onClick={onBack}>
          Quay lại đăng nhập
        </Button>
      </div>
    </div>
  );
}
