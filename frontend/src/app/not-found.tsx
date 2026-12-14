import type { Metadata } from 'next';
import { NotFoundView } from '@/features/he-thong/system-state';

export const metadata: Metadata = { title: 'Không tìm thấy trang' };

/** Mọi đường dẫn không khớp route và mọi lời gọi notFound() (specs/trang-loi). */
export default function NotFound() {
  return <NotFoundView />;
}
