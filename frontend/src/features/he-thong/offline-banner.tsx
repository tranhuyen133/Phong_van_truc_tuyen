'use client';

import { Alert } from '@/components/ui/alert';
import { useOnline } from '@/lib/use-online';

/** FR-44 (màn 47, khối 3): dải báo khi mất mạng trong phòng luyện / phòng code. Có mạng thì không hiện gì. */
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <Alert tone="warning" className="mx-auto mb-gutter-md w-full max-w-3xl">
      Mất kết nối – đang chờ mạng trở lại. Chữ bạn đã gõ vẫn được giữ.
    </Alert>
  );
}
