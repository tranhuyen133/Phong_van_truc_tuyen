import type { Metadata } from 'next';
import { AuthStatusLayout } from '@/components/layout/auth-status-layout';
import { ForgotPasswordForm } from '@/features/tai-khoan/forgot-password-form';

export const metadata: Metadata = { title: 'Quên mật khẩu — InterviewHub' };

export default function Page() {
  return (
    <AuthStatusLayout>
      <ForgotPasswordForm />
    </AuthStatusLayout>
  );
}
