import { cn } from '@/components/ui/cn';
import { Icon } from '@/components/ui/icon';

const STEPS = ['Đọc tệp và tách thông tin', 'Kiểm tra', 'Chấm điểm'];

/** Các bước xử lý CV. Không hiện phần trăm: server không đo được tiến độ thật (spec cv-day-du). */
export function CvSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Các bước xử lý CV" className="grid gap-2 sm:grid-cols-3">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const now = n === current;
        return (
          <li
            key={label}
            aria-current={now ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-md border bg-surface-container px-3 py-2 text-left font-label text-label-sm',
              done ? 'border-success text-on-surface' : now ? 'border-primary text-primary-text' : 'border-outline text-on-surface-variant',
            )}
          >
            <Icon name={done ? 'check_circle' : now ? 'pending' : 'radio_button_unchecked'} className="text-title-md" />
            <span>{`${n}. ${label}`}</span>
            {done && <span className="sr-only">(xong)</span>}
          </li>
        );
      })}
    </ol>
  );
}
