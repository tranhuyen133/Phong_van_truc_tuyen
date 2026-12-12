import type { Metadata } from 'next';
import { AuthSplitLayout } from '@/components/layout/auth-split-layout';
import { RegisterForm } from '@/features/tai-khoan/register-form';

export const metadata: Metadata = { title: 'Đăng ký — InterviewHub' };

export default function Page() {
  return (
    <AuthSplitLayout>
      <RegisterForm />
    </AuthSplitLayout>
  );
}
