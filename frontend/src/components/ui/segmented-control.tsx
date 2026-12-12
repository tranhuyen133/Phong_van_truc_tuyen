'use client';

import { cn } from './cn';

/** Nút chuyển kiểu "tab" (một lựa chọn trong vài lựa chọn), đọc như nhóm radio. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-md border border-outline bg-surface-container-low p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'rounded-sm px-3 py-1 font-label text-label-lg transition-colors duration-state-change ease-state-change',
              on ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
