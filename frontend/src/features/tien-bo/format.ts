import type { SeriesTone } from '@/components/ui/line-chart';

/** "2026-12-07" → "07/12" */
export function dayMonth(date: string): string {
  const [, m, d] = date.split('-');
  return `${d}/${m}`;
}

/** "2026-12-07" → "07/12/2026" */
export function fullDate(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

/** Quá 90 phút thường là bỏ đi rồi quay lại, nên không ghi số cụ thể (spec tien-bo). */
export function duration(sec: number | null): string {
  if (sec === null) return '—';
  const min = Math.max(1, Math.round(sec / 60));
  return min > 90 ? '> 90 phút' : `${min} phút`;
}

/** +2 / −1 / ±0 (dấu trừ thật để đọc rõ). */
export function signed(n: number | null): string {
  if (n === null) return '';
  const v = Math.round(n * 10) / 10;
  const s = Math.abs(v).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : '±0';
}

const TONES: SeriesTone[] = ['primary', 'success', 'accent', 'neutral'];
export const toneAt = (i: number): SeriesTone => TONES[i % TONES.length];
