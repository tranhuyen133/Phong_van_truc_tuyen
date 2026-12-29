import type { InputHTMLAttributes } from 'react';
import { cn } from './cn';

/** Công tắc bật/tắt: checkbox thật nên bàn phím và trình đọc màn hình dùng được. */
export function Switch({ label, className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role'> & { label: string }) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2 whitespace-nowrap font-label text-label-sm text-on-surface', className)}>
      {label}
      <input
        type="checkbox"
        role="switch"
        className={cn(
          'relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full border border-on-surface-variant bg-surface-container-low',
          'before:absolute before:inset-y-0.5 before:left-0.5 before:w-4 before:rounded-full before:bg-on-surface-variant before:content-[""]',
          'before:transition-transform before:duration-state-change checked:border-primary checked:bg-primary checked:before:translate-x-5 checked:before:bg-on-primary',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        )}
        {...rest}
      />
    </label>
  );
}
