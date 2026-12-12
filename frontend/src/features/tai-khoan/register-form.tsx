'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { PasswordStrength } from '@/components/ui/password-strength';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { ApiError, authApi } from '@/lib/api';
import { getToken, saveToken, TRANG_SAU_DANG_NHAP } from '@/lib/session';
import { validateEmail, validateName, validateNewPassword } from '@/lib/validation';

interface Errors {
  name?: string;
  email?: string;
  password?: string;
  age?: string;
}

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (getToken()) router.replace(TRANG_SAU_DANG_NHAP);
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const found: Errors = {
      name: validateName(name),
      email: validateEmail(email),
      password: validateNewPassword(password),
      age: ageConfirmed ? undefined : 'Bạn cần xác nhận đã đủ 16 tuổi',
    };
    setErrors(found);
    setApiError(null);
    if (Object.values(found).some(Boolean)) return;

    setSubmitting(true);
    const cleanEmail = email.trim();
    try {
      // Backend chưa nhận ageConfirmed (forbidNonWhitelisted → 400), nên ô 16 tuổi chỉ kiểm tra ở đây (xem plan.md).
      const { accessToken } = await authApi.register({ name: name.trim(), email: cleanEmail, password });
      saveToken(accessToken);
      router.push(`/xac-thuc-email?email=${encodeURIComponent(cleanEmail)}`);
    } catch (err) {
      setApiError(err instanceof ApiError ? err : new ApiError(0, ['Không kết nối được máy chủ. Vui lòng thử lại.']));
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-lg text-on-surface">Tạo tài khoản</h2>
        <p className="font-body text-body-md text-on-surface-variant">Bắt đầu luyện phỏng vấn với AI, miễn phí.</p>
      </div>

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        <TextField
          label="Họ tên"
          autoComplete="name"
          placeholder="Nguyễn Văn Minh"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="ten@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <div>
          <PasswordField
            label="Mật khẩu"
            autoComplete="new-password"
            maxLength={128}
            hint="Ít nhất 8 ký tự"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <PasswordStrength value={password} />
        </div>
        <Checkbox
          label="Tôi xác nhận đã đủ 16 tuổi"
          checked={ageConfirmed}
          onChange={(e) => setAgeConfirmed(e.target.checked)}
          error={errors.age}
        />
        <p className="font-body text-body-sm text-on-surface-variant">
          Đăng ký nghĩa là bạn đã đọc{' '}
          <Link href="/chinh-sach-du-lieu" className="text-primary-text underline">
            Chính sách dữ liệu cá nhân
          </Link>
          .
        </p>
        {apiError && (
          <Alert tone="error">
            {apiError.messages.map((m) => (
              <span key={m} className="block">
                {m}
              </span>
            ))}
            {apiError.status === 409 && (
              <Link href="/dang-nhap" className="font-label text-label-lg underline">
                Đăng nhập
              </Link>
            )}
          </Alert>
        )}
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Tạo tài khoản
        </Button>
      </form>

      <p className="text-center font-body text-body-sm text-on-surface-variant">
        Đã có tài khoản?{' '}
        <Link href="/dang-nhap" className="font-label text-label-lg text-primary-text hover:underline">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
