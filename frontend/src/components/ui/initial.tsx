import { cn } from './cn';

/** Chữ cái đầu của tên gọi (từ cuối) thay cho ảnh chân dung. */
export function Initial({ name, className }: { name: string; className?: string }) {
  const letter = name.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase() ?? '';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full border border-outline bg-primary-container font-label text-label-lg text-on-primary-container',
        className,
      )}
    >
      {letter}
    </span>
  );
}
