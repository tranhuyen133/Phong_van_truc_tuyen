export interface RadarAxis {
  key: string;
  label: string;
  value: number;
}

const W = 320;
const H = 250;
const CX = W / 2;
const CY = H / 2;
const R = 70;

/** Chia nhãn thành các dòng ngắn để không tràn khỏi hình. */
function lines(label: string, max = 11): string[] {
  const out: string[] = [];
  for (const w of label.split(' ')) {
    const last = out[out.length - 1];
    if (last !== undefined && last.length + 1 + w.length <= max) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out;
}

/**
 * Biểu đồ mạng nhện SVG tự vẽ (spec goc-luyen-tap): mỗi tiêu chí một trục, đỉnh càng xa tâm điểm càng cao.
 * Dưới 3 trục không thành hình nên không vẽ. Kèm bảng số liệu ẩn cho trình đọc màn hình.
 */
export function RadarChart({ title, axes, max = 4 }: { title: string; axes: RadarAxis[]; max?: number }) {
  if (axes.length < 3) return null;
  const at = (i: number, r: number) => {
    const a = (2 * Math.PI * i) / axes.length - Math.PI / 2;
    return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
  };
  const polygon = (radius: (i: number) => number) =>
    axes
      .map((_, i) => at(i, radius(i)))
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
  const score = (i: number) => (R * Math.min(max, Math.max(0, axes[i].value))) / max;

  return (
    <>
      <svg role="img" aria-label={title} viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full max-w-xs">
        {Array.from({ length: max }, (_, k) => (
          <polygon
            key={k}
            points={polygon(() => (R * (k + 1)) / max)}
            className={k === max - 1 ? 'fill-surface-container stroke-outline-strong' : 'fill-none stroke-outline'}
            strokeWidth={1}
          />
        )).reverse()}
        {axes.map((a, i) => {
          const p = at(i, R);
          return <line key={a.key} x1={CX} y1={CY} x2={p.x} y2={p.y} className="stroke-outline" strokeWidth={1} />;
        })}
        <polygon points={polygon(score)} className="fill-accent/40 stroke-primary" strokeWidth={2} strokeLinejoin="round" />
        {axes.map((a, i) => {
          const p = at(i, score(i));
          const l = at(i, R + 10);
          const text = lines(`${a.label} (${a.value})`);
          const side = Math.abs(l.x - CX) < 1 ? 'middle' : l.x > CX ? 'start' : 'end';
          // Nhãn trên đỉnh xếp ngược lên, dưới đáy xếp xuôi xuống, hai bên canh giữa theo chiều dọc.
          const up = l.y < CY - R / 2 ? text.length - 1 : l.y > CY + R / 2 ? 0 : (text.length - 1) / 2;
          return (
            <g key={a.key}>
              <circle cx={p.x} cy={p.y} r={4} className="fill-primary" />
              <text textAnchor={side} className="fill-on-surface font-label text-label-sm">
                {text.map((t, k) => (
                  <tspan key={k} x={l.x} y={l.y + 4 + (l.y > CY + R / 2 ? 6 : 0) + (k - up) * 15}>
                    {t}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="sr-only">
        <table aria-label={title}>
          <tbody>
            {axes.map((a) => (
              <tr key={a.key}>
                <th scope="row">{a.label}</th>
                <td>
                  {a.value}/{max}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
