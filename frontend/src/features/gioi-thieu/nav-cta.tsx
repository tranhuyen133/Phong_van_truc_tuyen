'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getToken } from '@/lib/session';
import { LINK_PRIMARY, LINK_SECONDARY } from './styles';

/**
 * Nút trên thanh trên. Trang dựng tĩnh lúc build nên không biết ai đang xem; sau khi tải mới đọc token ở trình duyệt
 * (spec: đã đăng nhập thì "Vào trang chủ").
 */
export function NavCta() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    // Đồng bộ với trạng thái của trình duyệt (localStorage), không có cách đọc lúc render tĩnh.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSignedIn(getToken() !== null);
  }, []);

  if (signedIn) {
    return (
      <Link href="/trang-chu" className={LINK_PRIMARY}>
        Vào trang chủ
      </Link>
    );
  }
  return (
    <>
      {/* Bọc span để ẩn trên mobile: lớp `hidden` đặt cùng `inline-flex` của nút thì `inline-flex` thắng. */}
      <span className="hidden sm:inline-flex">
        <Link href="/dang-nhap" className={LINK_SECONDARY}>
          Đăng nhập
        </Link>
      </span>
      <Link href="/dang-ky" className={LINK_PRIMARY}>
        Bắt đầu miễn phí
      </Link>
    </>
  );
}
