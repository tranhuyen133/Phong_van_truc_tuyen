import Link from 'next/link';
import { TEN_SAN_PHAM } from '@/lib/ten-san-pham';
import { cn } from './cn';

/** Logo sản phẩm. Quy tắc L2: ô vàng có viền đậm ở mọi nơi. */
export function Logo({ href = '/', compact = false, className }: { href?: string; compact?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn('inline-flex items-center gap-3', className)}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-sm border border-outline-strong bg-accent text-on-accent">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 7L4 12L8 17" />
          <path d="M16 7L20 12L16 17" />
          <path d="M13 5L11 19" />
        </svg>
      </span>
      {!compact && <span className="font-headline text-headline-md text-on-surface">{TEN_SAN_PHAM}</span>}
      {compact && <span className="sr-only">{TEN_SAN_PHAM}</span>}
    </Link>
  );
}
