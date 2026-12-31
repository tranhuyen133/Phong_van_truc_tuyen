'use client';

import { Alert } from '@/components/ui/alert';
import { Icon } from '@/components/ui/icon';
import { useOnline } from '@/lib/use-online';

/** Màn 47, khối 3: dải đỏ khi mất mạng trong phòng luyện / phòng code. Có mạng thì không hiện gì. */
export function OfflineBanner({ kept }: { kept: 'Code' | 'Chữ' }) {
  const online = useOnline();
  if (online) return null;
  return (
    <Alert tone="error" icon="wifi_off" className="mx-auto w-full max-w-3xl">
      <p className="font-label text-label-lg">Mất kết nối – đang chờ mạng trở lại</p>
      <p className="mt-1 flex items-center gap-1">
        <Icon name="check_circle" className="text-title-md" />
        {kept} bạn đã gõ vẫn được giữ
      </p>
    </Alert>
  );
}
