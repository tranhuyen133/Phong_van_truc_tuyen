'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { ApiError, authApi, isTwoFactorChallenge, type AuthResult, type TwoFactorChallenge } from '@/lib/api';
import { getToken, homeFor, safeNext, saveToken } from '@/lib/session';
import { validateEmail, validatePasswordRequired } from '@/lib/validation';
import { TwoFactorStep } from './two-factor-step';

interface Errors {
  email?: string;
  password?: string;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** FR-37: mật khẩu đúng nhưng còn bước nhập mã. Vé chỉ giữ trong bộ nhớ của form. */
  const [challenge, setChallenge] = useState<TwoFactorChallenge | null>(null);

  // Đã đăng nhập thì không cần ở trang này.
  useEffect(() => {
    if (getToken()) router.replace(next);
  }, [router, next]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const found: Errors = { email: validateEmail(email), password: validatePasswordRequired(password) };
    setErrors(found);
    setApiError(null);
    if (found.email || found.password) return;

    setSubmitting(true);
    try {
      const result = await authApi.login({ email: email.trim(), password });
      if (isTwoFactorChallenge(result)) {
        setChallenge(result);
        setPassword('');
        setSubmitting(false);
        return;
      }
      finish(result);
    } catch (err) {
      setApiError(err instanceof ApiError ? err : new ApiError(0, ['Không kết nối được máy chủ. Vui lòng thử lại.']));
      setSubmitting(false);
    }
  }

  function finish({ accessToken, user }: AuthResult) {
    saveToken(accessToken, remember);
    // Có ?next= thì về đúng trang đó; không có thì về trang chính theo vai trò (quản trị: /quan-tri).
    router.replace(searchParams.get('next') ? next : homeFor(user.role));
  }

  const wrongCredentials = apiError?.status === 401;

  if (challenge) {
    return <TwoFactorStep ticket={challenge.ticket} email={challenge.email} onDone={finish} onBack={() => setChallenge(null)} />;
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-lg text-on-surface">Chào mừng trở lại</h2>
        <p className="font-body text-body-md text-on-surface-variant">Đăng nhập để tiếp tục luyện phỏng vấn cùng AI.</p>
      </div>

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="ten@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          invalid={wrongCredentials}
        />
        <PasswordField
          label="Mật khẩu"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          invalid={wrongCredentials}
        />
        {apiError && <Alert tone="error">{apiError.messages.join(' ')}</Alert>}
        <div className="flex items-center justify-between gap-gutter-md">
          <Checkbox label="Ghi nhớ đăng nhập" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <Link href="/quen-mat-khau" className="font-label text-label-sm text-primary-text hover:underline">
            Quên mật khẩu?
          </Link>
        </div>
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Đăng nhập
        </Button>
      </form>

      <p className="text-center font-body text-body-sm text-on-surface-variant">
        Chưa có tài khoản?{' '}
        <Link href="/dang-ky" className="font-label text-label-lg text-primary-text hover:underline">
          Đăng ký
        </Link>
      </p>
    </div>
  );
}
