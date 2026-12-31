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

/** Nhãn tháng đặt ở cột (tuần) có ngày đầu tiên của tháng; bỏ nhãn đứng sát nhãn sau để không đè chữ. */
function monthLabels(days: { date: string }[], first: number): { col: number; text: string }[] {
  const all: { col: number; text: string }[] = [];
  days.forEach((d, i) => {
    if (i > 0 && days[i - 1].date.slice(0, 7) === d.date.slice(0, 7)) return;
    all.push({ col: Math.floor((first + i) / 7), text: `Thg ${Number(d.date.slice(5, 7))}` });
  });
  return all.filter((l, i) => i === all.length - 1 || all[i + 1].col - l.col > 2);
}

/**
 * Lịch nhiệt các ngày đã luyện: cột = tuần, hàng = thứ (T2 → CN), rộng hết khung. Mức màu theo số buổi 0, 1, 2, 3+.
 * Mỗi ô có title để rê chuột xem; cả lưới là một hình có nhãn (số liệu tóm tắt nằm ở dòng chữ bên ngoài).
 */
export function Heatmap({ label, days }: { label: string; days: { date: string; count: number }[] }) {
  // Thứ của ngày đầu: 0 = T2 … 6 = CN, để ô rơi đúng hàng.
  const first = days[0] ? (new Date(`${days[0].date}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  const weeks = Math.ceil((first + days.length) / 7);
  return (
    <div className="overflow-x-auto pb-1">
      <div
        role="img"
        aria-label={label}
        className="grid gap-1 font-label text-label-sm text-on-surface-variant"
        // Cột đầu là thứ, hàng đầu là tháng; ô tối thiểu 16px (màn hẹp thì lịch tự cuộn ngang trong khung).
        style={{ gridTemplateColumns: `max-content repeat(${weeks}, minmax(16px, 1fr))` }}
      >
        {monthLabels(days, first).map((m) => (
          <span
            key={m.col}
            className={cn('w-0 whitespace-nowrap', m.col >= weeks - 2 && 'w-auto justify-self-end')}
            style={{ gridRow: 1, gridColumn: m.col >= weeks - 2 ? `${m.col} / span ${weeks - m.col + 2}` : m.col + 2 }}
          >
            {m.text}
          </span>
        ))}
        {['T2', 'T4', 'T6', 'CN'].map((t, i) => (
          <span key={t} className="self-center pr-1" style={{ gridRow: i * 2 + 2, gridColumn: 1 }}>
            {t}
          </span>
        ))}
        {days.map((d, i) => {
          const lv = levelOf(d.count);
          return (
            <span
              key={d.date}
              data-day={d.date}
              data-level={lv}
              title={`${dm(d.date)}: ${d.count > 0 ? `${d.count} buổi` : 'chưa luyện'}`}
              className={cn('aspect-square rounded-sm border', LEVEL[lv])}
              style={{ gridRow: ((first + i) % 7) + 2, gridColumn: Math.floor((first + i) / 7) + 2 }}
            />
          );
        })}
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
