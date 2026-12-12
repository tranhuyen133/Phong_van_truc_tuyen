import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthStatusLayout } from '@/components/layout/auth-status-layout';
import { ResetPasswordForm } from '@/features/tai-khoan/reset-password-form';

export const metadata: Metadata = { title: 'Đặt lại mật khẩu — InterviewHub' };

export default function Page() {
  return (
    <AuthStatusLayout>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthStatusLayout>
  );
}
