import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthSplitLayout } from '@/components/layout/auth-split-layout';
import { LoginForm } from '@/features/tai-khoan/login-form';

export const metadata: Metadata = { title: 'Đăng nhập — InterviewHub' };

export default function Page() {
  return (
    <AuthSplitLayout>
      {/* LoginForm đọc ?next từ URL nên cần Suspense (cacheComponents). */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthSplitLayout>
  );
}
