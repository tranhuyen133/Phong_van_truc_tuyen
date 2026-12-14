import { cn } from './cn';

const LEVEL = [
  'bg-surface-container-low border-outline',
  'bg-primary-container border-primary',
  'bg-accent border-outline-strong',
  'bg-primary border-primary',
] as const;

function levelOf(count: number): 0 | 1 | 2 | 3 {
  return count <= 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : 3;
}

function dm(date: string) {
  const [, m, d] = date.split('-');
  return `${d}/${m}`;
}

/**
 * Lịch nhiệt các ngày đã luyện: cột = tuần, hàng = thứ (T2 → CN). Mức màu theo số buổi 0, 1, 2, 3+.
 * Mỗi ô có title để rê chuột xem; cả lưới là một hình có nhãn (số liệu tóm tắt nằm ở dòng chữ bên ngoài).
 */
export function Heatmap({ label, days }: { label: string; days: { date: string; count: number }[] }) {
  // Thứ của ngày đầu: 0 = T2 … 6 = CN, để ô rơi đúng hàng.
  const first = days[0] ? (new Date(`${days[0].date}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex gap-2">
        <div className="grid grid-rows-7 gap-1 pt-0 font-label text-label-sm text-on-surface-variant" aria-hidden="true">
          {['T2', '', 'T4', '', 'T6', '', 'CN'].map((t, i) => (
            <span key={i} className="flex h-4 items-center">
              {t}
            </span>
          ))}
        </div>
        <div role="img" aria-label={label} className="grid grid-flow-col grid-rows-7 gap-1">
          {Array.from({ length: first }, (_, i) => (
            <span key={`pad-${i}`} className="size-4" />
          ))}
          {days.map((d) => {
            const lv = levelOf(d.count);
            return (
              <span
                key={d.date}
                data-day={d.date}
                data-level={lv}
                title={`${dm(d.date)}: ${d.count > 0 ? `${d.count} buổi` : 'chưa luyện'}`}
                className={cn('size-4 rounded-sm border', LEVEL[lv])}
              />
            );
          })}
        </div>
      </div>
      <p className="mt-2 flex items-center gap-1 font-label text-label-sm text-on-surface-variant" aria-hidden="true">
        Ít
        {LEVEL.map((c, i) => (
          <span key={i} className={cn('size-3 rounded-sm border', c)} />
        ))}
        Nhiều
      </p>
    </div>
  );
}
