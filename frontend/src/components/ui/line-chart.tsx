'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from './cn';

export type SeriesTone = 'primary' | 'success' | 'accent' | 'neutral';

export interface Series {
  key: string;
  name: string;
  tone: SeriesTone;
  /** Một giá trị cho mỗi nhãn; null = không có điểm (đường bị ngắt, không vẽ 0). */
  values: (number | null)[];
}

const STROKE: Record<SeriesTone, string> = {
  primary: 'stroke-primary',
  success: 'stroke-success',
  accent: 'stroke-accent',
  neutral: 'stroke-on-surface-variant',
};
const FILL: Record<SeriesTone, string> = {
  primary: 'fill-primary',
  success: 'fill-success',
  accent: 'fill-accent',
  neutral: 'fill-on-surface-variant',
};
export const SWATCH: Record<SeriesTone, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  accent: 'bg-accent',
  neutral: 'bg-on-surface-variant',
};

const H = 220;
const PAD = { left: 36, right: 16, top: 12, bottom: 28 };

/**
 * Biểu đồ đường SVG tự vẽ (spec tien-bo: không thêm thư viện). Vẽ theo pixel thật của khung (ResizeObserver)
 * để chữ và chấm không bị co giãn. Kèm bảng số liệu ẩn cho trình đọc màn hình.
 */
export function LineChart({
  title,
  labels,
  series,
  min = 1,
  max = 4,
  format = (v: number) => String(v),
  className,
}: {
  title: string;
  labels: string[];
  series: Series[];
  min?: number;
  max?: number;
  format?: (v: number) => string;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<{ s: number; i: number } | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = labels.length;
  const plotW = width - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n <= 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v: number) => PAD.top + ((max - v) * plotH) / (max - min);
  const ticks = Array.from({ length: max - min + 1 }, (_, k) => max - k);
  // Mỗi nhãn ngày "dd/mm" cần khoảng 52px; thưa nhãn theo bề ngang thật để không đè nhau.
  const maxLabels = Math.max(2, Math.floor(plotW / 52));
  const every = Math.max(1, Math.ceil(n / maxLabels));

  const segments = (values: (number | null)[]) => {
    const out: string[] = [];
    let cur: string[] = [];
    values.forEach((v, i) => {
      if (v === null) {
        if (cur.length) out.push(cur.join(' '));
        cur = [];
      } else {
        cur.push(`${cur.length ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`);
      }
    });
    if (cur.length) out.push(cur.join(' '));
    return out;
  };

  const tip = hover && series[hover.s].values[hover.i];

  return (
    <div ref={boxRef} className={cn('relative w-full', className)}>
      <svg role="img" aria-label={title} width={width} height={H} className="block max-w-full">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="stroke-outline" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-on-surface-variant font-mono text-mono-sm">
              {format(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) =>
          // Nhãn cuối luôn hiện; bỏ nhãn đều đặn đứng quá sát nhãn cuối.
          (i % every === 0 && (i === n - 1 || n - 1 - i >= every)) || i === n - 1 ? (
            <text
              key={`${l}-${i}`}
              x={x(i)}
              y={H - 8}
              textAnchor="middle"
              className={cn('font-mono text-mono-sm', i === n - 1 ? 'fill-on-surface' : 'fill-on-surface-variant')}
            >
              {l}
            </text>
          ) : null,
        )}
        {series.map((s, si) => (
          <g key={s.key} data-series={s.key}>
            {segments(s.values).map((d, k) => (
              <path
                key={k}
                d={d}
                fill="none"
                strokeWidth={2}
                strokeDasharray={s.tone === 'neutral' ? '5 4' : undefined}
                className={STROKE[s.tone]}
              />
            ))}
            {s.values.map((v, i) =>
              v === null ? null : (
                <circle
                  key={i}
                  data-testid={`diem-${s.key}-${i}`}
                  cx={x(i)}
                  cy={y(v)}
                  r={hover?.s === si && hover.i === i ? 6 : 4}
                  className={cn(FILL[s.tone], 'cursor-pointer stroke-surface-container')}
                  strokeWidth={2}
                  onMouseEnter={() => setHover({ s: si, i })}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => setHover({ s: si, i })}
                />
              ),
            )}
          </g>
        ))}
      </svg>

      {hover && typeof tip === 'number' && (
        <div
          role="tooltip"
          className={cn(
            'pointer-events-none absolute -translate-y-full rounded-md border border-outline bg-surface-container px-2 py-1',
            'font-body text-body-sm whitespace-nowrap text-on-surface shadow-md',
            // Gần mép thì neo chú thích vào trong khung, không lòi ra ngoài.
            x(hover.i) > width * 0.66 ? '-translate-x-full' : x(hover.i) < width * 0.33 ? '' : '-translate-x-1/2',
          )}
          style={{ left: x(hover.i) + (x(hover.i) > width * 0.66 ? 8 : x(hover.i) < width * 0.33 ? -8 : 0), top: y(tip) - 10 }}
        >
          {labels[hover.i]} · {series[hover.s].name}: {format(tip)}
        </div>
      )}

      {/* sr-only phải đặt ở thẻ bọc: <table> không chịu cắt theo width 1px/overflow nên sẽ làm trang cuộn ngang. */}
      <div className="sr-only">
      <table aria-label={title}>
        <thead>
          <tr>
            <th scope="col">Buổi</th>
            {series.map((s) => (
              <th key={s.key} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((l, i) => (
            <tr key={`${l}-${i}`}>
              <td>{l}</td>
              {series.map((s) => {
                const v = s.values[i];
                return <td key={s.key}>{v === null ? '—' : format(v)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
