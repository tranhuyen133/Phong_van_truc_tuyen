import { cn } from '@/components/ui/cn';
import { SWATCH } from '@/components/ui/line-chart';
import type { Progress } from '@/lib/api';
import { signed, toneAt } from './format';

/** Chú thích màu của biểu đồ: tên tiêu chí, điểm buổi gần nhất, mức thay đổi so với buổi đầu. */
export function CriteriaLegend({ data }: { data: Progress }) {
  const { criteria, points, summary } = data;
  return (
    <ul aria-label="Chú thích tiêu chí" className="flex flex-wrap gap-x-gutter-lg gap-y-2">
      {criteria.map((c, i) => {
        const s = summary.perCriterion.find((x) => x.key === c.key);
        const tone = toneAt(i);
        return (
          <li key={c.key} className="flex items-center gap-2 font-body text-body-sm text-on-surface">
            <span aria-hidden="true" className={cn('h-1 w-4 rounded-full', SWATCH[tone])} />
            <span>{c.name}</span>
            {s?.latest !== null && s?.latest !== undefined && <span className="font-mono text-mono-sm">{s.latest}/4</span>}
            {s?.change !== null && s?.change !== undefined && points.length > 1 && (
              <span
                className={cn(
                  'font-mono text-mono-sm',
                  s.change > 0 ? 'text-on-success-container' : s.change < 0 ? 'text-on-error-container' : 'text-on-surface-variant',
                )}
              >
                {signed(s.change)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
