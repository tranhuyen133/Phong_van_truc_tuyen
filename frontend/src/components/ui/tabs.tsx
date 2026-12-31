'use client';

import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from './cn';

/** Tab gạch chân. Phím trái/phải chuyển tab, như mẫu tab của WAI-ARIA. */
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  children,
}: {
  label: string;
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Nội dung của tab đang chọn. */
  children: ReactNode;
}) {
  const id = useId();
  const refs = useRef(new Map<T, HTMLButtonElement>());

  function onKeyDown(e: KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const index = tabs.findIndex((t) => t.value === value);
    const next = tabs[(index + step + tabs.length) % tabs.length].value;
    onChange(next);
    refs.current.get(next)?.focus();
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex gap-gutter-lg border-b border-outline">
        {tabs.map((t) => {
          const on = t.value === value;
          return (
            <button
              key={t.value}
              ref={(el) => {
                if (el) refs.current.set(t.value, el);
                else refs.current.delete(t.value);
              }}
              type="button"
              role="tab"
              id={`${id}-${t.value}`}
              aria-selected={on}
              aria-controls={`${id}-panel`}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.value)}
              className={cn(
                '-mb-px whitespace-nowrap border-b-2 py-2 font-label text-label-lg focus-visible:outline-2 focus-visible:outline-primary',
                on ? 'border-primary text-primary-text' : 'border-transparent text-on-surface-variant hover:text-on-surface',
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`}>
        {children}
      </div>
    </div>
  );
}
