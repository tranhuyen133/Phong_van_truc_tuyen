'use client'; // Error boundary của Next phải là Client Component.

import { ErrorView } from '@/features/he-thong/system-state';

/** Lỗi ngoài dự kiến khi render một trang (specs/trang-loi). Next 16.5 truyền `{ error, retry }`. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorView error={error} retry={retry} />;
}
