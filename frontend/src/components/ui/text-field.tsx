'use client';

import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from './cn';
import { FieldError } from './field-error';
import { Icon } from './icon';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  error?: string;
  hint?: string;
  /** Phần tử nằm bên phải nhãn, ví dụ liên kết "Quên mật khẩu?". */
  labelAside?: ReactNode;
  /** Phần tử nằm trong ô, sát mép phải (nút hiện mật khẩu). */
  trailing?: ReactNode;
  /** Đánh dấu ô sai mà không có câu lỗi riêng (lỗi chung hiện ở chỗ khác, ví dụ sai mật khẩu). */
  invalid?: boolean;
}

/** Quy tắc L4, L5: nền trắng, cao 40px, bo 10px; focus viền xanh, không vòng sáng. */
export function TextField({ label, error, hint, labelAside, trailing, invalid, className, ...rest }: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <label htmlFor={id} className="font-label text-label-lg text-on-surface">
          {label}
        </label>
        {labelAside}
      </div>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error || invalid ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-10 w-full rounded-md border bg-surface-container px-3 font-body text-body-md text-on-surface',
            'placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-0',
            'transition-colors duration-state-change ease-state-change',
            error || invalid ? 'border-error' : 'border-outline',
            trailing ? 'pr-11' : undefined,
          )}
          {...rest}
        />
        {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
      </div>
      {hint && !error && (
        <p id={hintId} className="mt-2 font-body text-body-sm text-on-surface-variant">
          {hint}
        </p>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

export type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'trailing'>;

export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          className="inline-flex size-8 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Icon name={visible ? 'visibility_off' : 'visibility'} className="text-headline-md" />
        </button>
      }
    />
  );
}
