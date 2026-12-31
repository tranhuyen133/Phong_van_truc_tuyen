import type { ReactNode } from 'react';
import { cn } from './cn';
import { Icon } from './icon';

export type AlertTone = 'error' | 'success' | 'info' | 'warning';

const tones: Record<AlertTone, { box: string; icon: string; iconName: string }> = {
  error: { box: 'border-error bg-error-container text-on-error-container', icon: 'text-error', iconName: 'error' },
  success: {
    box: 'border-success bg-success-container text-on-success-container',
    icon: 'text-success',
    iconName: 'check_circle',
  },
  info: {
    box: 'border-outline bg-primary-container text-on-primary-container',
    icon: 'text-primary',
    iconName: 'info',
  },
  warning: {
    box: 'border-outline-strong bg-accent-container text-on-accent-container',
    icon: 'text-on-accent-container',
    iconName: 'warning',
  },
};

export function Alert({
  tone,
  icon,
  children,
  className,
}: {
  tone: AlertTone;
  /** Tên icon thay cho icon mặc định của `tone`. */
  icon?: string;
  children: ReactNode;
  className?: string;
}) {
  const t = tones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2 rounded-md border px-3 py-2 font-body text-body-sm', t.box, className)}
    >
      <Icon name={icon ?? t.iconName} className={cn('text-title-md', t.icon)} />
      <div>{children}</div>
    </div>
  );
}
