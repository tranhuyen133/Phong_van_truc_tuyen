import type { HTMLAttributes } from 'react';
import { cn } from './cn';

/** Quy tắc L7: thẻ bo 14px, viền mảnh, không bóng. */
export function Card({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return <section className={cn('rounded-lg border border-outline bg-surface-container', className)} {...rest} />;
}
