'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from './cn';
import { Icon } from './icon';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Icon trong ô vàng cạnh tiêu đề (màn 47, khối 6). */
  icon?: string;
  children: ReactNode;
  /** Hàng nút cuối hộp. */
  actions: ReactNode;
}

/**
 * Hộp thoại (he-thong-thiet-ke 5.5): lớp phủ, có bóng, Esc để đóng,
 * giữ focus trong hộp, đóng xong trả focus về nút đã mở.
 */
export function Dialog({ open, title, icon, onClose, children, actions }: DialogProps) {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const box = boxRef.current;
    box?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !box) return;
      const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-gutter-md">
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn('max-h-full w-full max-w-md overflow-y-auto rounded-lg border border-outline bg-surface-container p-gutter-lg shadow-lg')}
      >
        <div className="flex items-start gap-3">
          {icon && (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-accent bg-accent-container text-on-accent-container">
              <Icon name={icon} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-headline text-headline-md text-on-surface">
              {title}
            </h2>
            <div className="mt-3 font-body text-body-md text-on-surface-variant">{children}</div>
          </div>
        </div>
        <div className="mt-gutter-lg flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{actions}</div>
      </div>
    </div>
  );
}
