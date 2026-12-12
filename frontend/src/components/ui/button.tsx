import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

/** Quy tắc L1, L6 trong docs/he-thong-thiet-ke.md: nút chính không viền; 3 cỡ 32/40/44px. */
const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-text',
  secondary: 'bg-surface-container text-on-surface border border-outline hover:bg-surface-container-low',
  accent: 'bg-accent text-on-accent border border-outline-strong',
  danger: 'bg-error text-on-error',
  ghost: 'text-primary-text hover:bg-primary-container',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 rounded-sm text-label-sm',
  md: 'h-10 px-4 rounded-md text-label-lg',
  lg: 'h-11 px-6 rounded-md text-label-lg',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  type = 'button',
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-label transition-colors duration-state-change ease-state-change',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
