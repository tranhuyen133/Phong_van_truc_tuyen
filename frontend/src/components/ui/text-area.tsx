'use client';

import { useId, type TextareaHTMLAttributes } from 'react';
import { cn } from './cn';
import { FieldError } from './field-error';

export interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  label: string;
  hint?: string;
  error?: string;
  /** Ẩn nhãn khỏi mắt (vẫn đọc được bằng trình đọc màn hình), ví dụ ô chat. */
  hideLabel?: boolean;
  /** Chữ đều nét cho code và dữ liệu test (FR-45). */
  mono?: boolean;
}

/** Ô nhập nhiều dòng, cùng quy tắc L4/L5 với TextField (nền trắng, bo 10px, focus viền xanh). */
export function TextArea({ label, hint, error, hideLabel, mono, className, maxLength, value, ...rest }: TextAreaProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const length = typeof value === 'string' ? value.length : 0;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className={cn('mb-2 block font-label text-label-lg text-on-surface', hideLabel && 'sr-only')}>
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'block w-full resize-y rounded-md border bg-surface-container px-3 py-2 text-on-surface',
          mono ? 'font-mono text-mono-md' : 'font-body text-body-md',
          'placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-0',
          error ? 'border-error' : 'border-outline',
        )}
        {...rest}
      />
      {(hint || maxLength) && !error && (
        <p id={hintId} className="mt-2 flex justify-between gap-2 font-body text-body-sm text-on-surface-variant">
          <span>{hint}</span>
          {maxLength && (
            <span className="font-mono text-mono-sm">
              {length}/{maxLength}
            </span>
          )}
        </p>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
