import type { ReactNode } from 'react';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { StatusIcon, type StatusTone } from '@/components/ui/status-icon';

/** Thẻ trạng thái căn giữa: icon tròn, tiêu đề, mô tả, nút. Dùng chung cho xác thực email và mật khẩu. */
export function StatusCard({
  icon,
  tone,
  badge,
  code,
  title,
  children,
  footer,
}: {
  icon: string;
  tone: StatusTone;
  /** Nhãn nhỏ phía trên icon, như Stitch ("Chờ xác thực", "Thành công"). */
  badge?: { tone: BadgeTone; text: string };
  /** Mã ngắn ngay trên tiêu đề (màn 47: "404"). */
  code?: string;
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-gutter-md p-gutter-lg text-center sm:p-gutter-xl">
      {badge && <Badge tone={badge.tone}>{badge.text}</Badge>}
      <StatusIcon name={icon} tone={tone} />
      {code && <span className="font-mono text-mono-md text-primary-text">{code}</span>}
      <h1 className="text-balance font-headline text-headline-md text-on-surface">{title}</h1>
      {children && <div className="flex w-full flex-col items-center gap-gutter-md font-body text-body-md text-on-surface-variant">{children}</div>}
      {footer && <div className="flex w-full flex-col gap-3 border-t border-outline pt-gutter-md">{footer}</div>}
    </Card>
  );
}
