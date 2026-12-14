import type { ReactNode } from 'react';
import { cn } from './cn';

export type BadgeTone = 'primary' | 'accent' | 'success' | 'error' | 'neutral';

const tones: Record<BadgeTone, string> = {
  primary: 'bg-primary-container text-on-primary-container',
  accent: 'border border-accent bg-accent-container text-on-accent-container',
  success: 'bg-success-container text-on-success-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container-low text-on-surface-variant',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-1 font-label text-label-sm', tones[tone], className)}>
      {children}
    </span>
  );
}
