import { useEffect } from 'react';

const QUESTION = 'Bạn có thay đổi chưa lưu. Bỏ các thay đổi này?';

export const confirmDiscard = () => window.confirm(QUESTION);

/** Đang có thay đổi chưa lưu: hỏi lại khi đóng tab hoặc bấm link sang trang khác. */
export function useUnsavedGuard(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest('a') : null;
      if (!link || link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (link.pathname === window.location.pathname) return;
      if (confirmDiscard()) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('beforeunload', onUnload);
    // Bắt ở pha capture để chạy trước khi Next chuyển trang.
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);
}
