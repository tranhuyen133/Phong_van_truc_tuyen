'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { ApiError, authApi } from '@/lib/api';
import { validateEmail } from '@/lib/validation';
import { StatusCard } from './status-card';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const found = validateEmail(email);
    setError(found);
    setApiError(null);
    if (found) return;

    setSubmitting(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setApiError(err instanceof ApiError ? err.messages.join(' ') : 'Không kết nối được máy chủ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    // Câu chữ giống nhau dù email có tồn tại hay không: không để lộ ai đã có tài khoản.
    return (
      <StatusCard
        icon="mark_email_read"
        tone="success"
        badge={{ tone: 'primary', text: 'Đã tiếp nhận yêu cầu' }}
        title="Đã gửi hướng dẫn đặt lại"
        footer={
          <Link href="/dang-nhap" className="inline-flex items-center justify-center gap-2 font-label text-label-sm text-primary-text hover:underline">
            <Icon name="arrow_back" className="text-body-md" />
            Quay lại đăng nhập
          </Link>
        }
      >
        <p>Nếu email tồn tại, bạn sẽ nhận được link trong vài phút.</p>
        <p className="w-full rounded-md border border-accent bg-accent-container p-gutter-md text-left font-body text-body-sm text-on-accent-container">
          Mẹo nhỏ: nếu chưa thấy thư trong hộp thư đến, hãy kiểm tra thêm mục Thư rác (Spam) hoặc Quảng cáo.
        </p>
      </StatusCard>
    );
  }

  return (
    <Card className="flex flex-col gap-gutter-md p-gutter-lg sm:p-gutter-xl">
      <span className="flex size-12 items-center justify-center rounded-md border border-outline bg-primary-container text-primary-text">
        <Icon name="lock_reset" className="text-headline-md" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">Quên mật khẩu?</h1>
        <p className="font-body text-body-md text-on-surface-variant">Nhập email, mình sẽ gửi link đặt lại mật khẩu.</p>
      </div>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="ten@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
        />
        {apiError && <Alert tone="error">{apiError}</Alert>}
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Gửi link đặt lại
        </Button>
      </form>
    </Card>
  );
}
