import type { Score } from '@/lib/api';
import { Badge, type BadgeTone } from './badge';

/** Thang nhận xét 1–4 (SRS v2): mỗi mức một nhãn chữ và một màu, không chỉ dựa vào màu. */
export const SCORE_LABELS: Record<Score, { label: string; tone: BadgeTone }> = {
  1: { label: 'Chưa đạt', tone: 'error' },
  2: { label: 'Cần cải thiện', tone: 'accent' },
  3: { label: 'Đạt', tone: 'primary' },
  4: { label: 'Tốt', tone: 'success' },
};

/** Mức 1–4 gần nhất của một điểm trung bình, để lấy nhãn chữ. */
export function scoreLevel(average: number): Score {
  return Math.min(4, Math.max(1, Math.round(average))) as Score;
}

export function ScoreBadge({ score }: { score: Score }) {
  const s = SCORE_LABELS[score];
  return (
    <Badge tone={s.tone}>
      <span className="font-mono text-mono-sm">{score}/4</span> · {s.label}
    </Badge>
  );
}
