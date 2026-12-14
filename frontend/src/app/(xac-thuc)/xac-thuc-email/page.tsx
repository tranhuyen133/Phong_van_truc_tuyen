import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthStatusLayout } from '@/components/layout/auth-status-layout';
import { VerifyEmail } from '@/features/tai-khoan/verify-email';

export const metadata: Metadata = { title: 'Xác thực email — InterviewHub' };

export default function Page() {
  return (
    <AuthStatusLayout>
      <Suspense>
        <VerifyEmail />
      </Suspense>
    </AuthStatusLayout>
  );
}
