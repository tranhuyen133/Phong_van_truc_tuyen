import type { ReactNode } from 'react';
import { Card } from './card';
import { cn } from './cn';
import { Icon } from './icon';

export interface EmptyStateProps {
  /** Tên biểu tượng Material Symbols. */
  icon: string;
  title?: string;
  children: ReactNode;
  /** Nút hoặc link hành động (tùy chọn). */
  action?: ReactNode;
  /** Nằm sẵn trong một thẻ khác: không vẽ thẻ riêng, khoảng đệm nhỏ hơn. */
  inline?: boolean;
  className?: string;
}

/** FR-44 (màn 47, khối 5): khối "chưa có gì" dùng chung, canh giữa. */
export function EmptyState({ icon, title, children, action, inline, className }: EmptyStateProps) {
  const body = (
    <>
      <Icon name={icon} className={cn('text-primary', inline ? 'text-headline-lg' : 'text-display-lg')} />
      {title && <h3 className="font-title text-title-md text-on-surface">{title}</h3>}
      <div className="font-body text-body-md text-on-surface-variant">{children}</div>
      {action}
    </>
  );
  const layout = 'flex flex-col items-center text-center';
  if (inline) return <div className={cn(layout, 'gap-gutter-sm py-gutter-md', className)}>{body}</div>;
  return <Card className={cn(layout, 'gap-gutter-md p-gutter-xl', className)}>{body}</Card>;
}
