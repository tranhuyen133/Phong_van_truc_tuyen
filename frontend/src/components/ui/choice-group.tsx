'use client';

import { useId, type ReactNode } from 'react';
import { cn } from './cn';
import { Icon } from './icon';

export interface Choice<T extends string> {
  value: T;
  label: string;
  description?: ReactNode;
  /** Tên icon Material Symbols, đứng trước nhãn. */
  icon?: string;
}

/**
 * Nhóm lựa chọn dạng thẻ, dùng radio thật nên bàn phím và trình đọc màn hình hoạt động như form thường.
 * Thẻ đang chọn: viền xanh, nền xanh nhạt (he-thong-thiet-ke 5.6).
 */
export function ChoiceGroup<T extends string>({
  legend,
  name,
  choices,
  value,
  onChange,
  columns = 'auto',
  hint,
  className,
}: {
  legend: string;
  name: string;
  choices: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  /** `one`: xếp dọc; `two`: hai cột từ khổ sm; `auto`: tự chia cột. */
  columns?: 'auto' | 'one' | 'two';
  /** Dòng nhỏ dưới tên nhóm. */
  hint?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <fieldset className={className}>
      <legend className="mb-2 font-label text-label-lg text-on-surface">{legend}</legend>
      {hint && <p className="mb-2 font-body text-body-sm text-on-surface-variant">{hint}</p>}
      <div className={cn('grid gap-gutter-sm', columns === 'one' ? '' : columns === 'two' ? 'sm:grid-cols-2' : 'grid-cols-[repeat(auto-fill,minmax(120px,1fr))]')}>
        {choices.map((c) => {
          const inputId = `${id}-${c.value}`;
          const descId = `${inputId}-mo-ta`;
          const nameId = `${inputId}-ten`;
          const checked = c.value === value;
          return (
            <label
              key={c.value}
              htmlFor={inputId}
              className={cn(
                'flex cursor-pointer flex-col gap-1 rounded-md border px-3 py-2 transition-colors duration-state-change ease-state-change',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                checked ? 'border-primary bg-primary-container' : 'border-outline bg-surface-container hover:bg-surface-container-low',
              )}
            >
              <span className="flex items-center gap-2">
                <input
                  id={inputId}
                  type="radio"
                  name={name}
                  value={c.value}
                  checked={checked}
                  onChange={() => onChange(c.value)}
                  // Tên = dòng chính; dòng phụ đọc là mô tả (cả hai nằm trong label nên bấm đâu cũng chọn được).
                  aria-labelledby={nameId}
                  aria-describedby={c.description ? descId : undefined}
                  className="size-4 accent-primary"
                />
                {c.icon && <Icon name={c.icon} className={cn('text-title-md', checked ? 'text-primary-text' : 'text-on-surface-variant')} />}
                <span id={nameId} className="font-label text-label-lg text-on-surface">
                  {c.label}
                </span>
              </span>
              {c.description && <span id={descId} className="pl-6 font-body text-body-sm text-on-surface-variant">{c.description}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
