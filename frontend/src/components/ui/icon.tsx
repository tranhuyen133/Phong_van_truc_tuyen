import { cn } from './cn';

const SIZE_CLASS = /\btext-(display|headline|title|body|label|mono)-/;

/**
 * Icon Material Symbols (giống Stitch). Tên icon: https://fonts.google.com/icons
 * Cỡ và màu đặt bằng lớp token ở `className` (vd. `text-title-md text-error`), mặc định 20px.
 * Font icon của Google tự đặt cỡ 24px, nên glyph nằm trong một span con lấy cỡ chữ từ span ngoài.
 */
export function Icon({ name, className, filled = false }: { name: string; className?: string; filled?: boolean }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex shrink-0 select-none', !SIZE_CLASS.test(className ?? '') && 'text-headline-md', className)}>
      <span className={cn('material-symbols-outlined', filled && 'icon-filled')}>{name}</span>
    </span>
  );
}
