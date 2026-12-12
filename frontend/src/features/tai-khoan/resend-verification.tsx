'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ApiError, authApi } from '@/lib/api';

/**
 * Nút "Gửi lại email xác minh" dùng ở trang chủ và trang thiết lập buổi luyện (FR-01b).
 * Kết quả hiện ngay dưới nút (role="status"; lỗi cũng hiện ở đây để không phải mở thêm hộp báo).
 */
export function ResendVerification({ email }: { email: string }) {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function send() {
    setSending(true);
    setResult(null);
    try {
      await authApi.resendVerification(email);
      setResult('Đã gửi lại email xác minh. Kiểm tra hộp thư (cả mục Spam).');
    } catch (err) {
      setResult(
        err instanceof ApiError && err.status === 429
          ? 'Bạn vừa gửi rồi. Đợi 1 phút rồi thử lại.'
          : err instanceof ApiError
            ? err.messages.join(' ')
            : 'Không kết nối được máy chủ. Vui lòng thử lại.',
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" loading={sending} onClick={send}>
        Gửi lại email xác minh
      </Button>
      {result && (
        <p role="status" className="font-body text-body-sm">
          {result}
        </p>
      )}
    </div>
  );
}
