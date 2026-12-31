import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Icon } from '@/components/ui/icon';
import { SCORE_LABELS, ScoreBadge, scoreLevel } from '@/components/ui/score-badge';
import type { CvCriterion, CvScores, JobMatch, Score } from '@/lib/api';
import { formatScore } from '../luyen-tap/format';

const CRITERIA: Record<CvCriterion, string> = {
  STRUCTURE: 'Cấu trúc',
  EXPERIENCE: 'Kinh nghiệm',
  SKILLS: 'Kỹ năng',
  SPELLING: 'Chính tả',
  MACHINE: 'Dễ đọc bằng máy',
};
const BAR: Record<Score, string> = { 1: 'bg-error', 2: 'bg-accent', 3: 'bg-primary', 4: 'bg-success' };
const RADIUS = 42;
const ROUND = 2 * Math.PI * RADIUS;

/** Điểm tổng và 5 tiêu chí, thang 1–4 như buổi luyện (specs/cv-day-du, mục 12). */
export function CvScoreCard({ scores, summary }: { scores: CvScores; summary: string }) {
  return (
    <section
      aria-label="Điểm CV"
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-strong bg-accent-container p-gutter-lg text-on-accent-container"
    >
      <div className="flex flex-wrap items-center gap-gutter-md">
        <div className="relative size-28 shrink-0">
          <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full -rotate-90">
            <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="9" className="stroke-surface-container" />
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${(scores.overall / 4) * ROUND} ${ROUND}`}
              className="stroke-accent"
            />
          </svg>
          <p className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-headline text-headline-lg">{formatScore(scores.overall)}</span>
            <span className="font-mono text-mono-sm">/ 4 điểm</span>
          </p>
        </div>
        <div className="flex min-w-40 flex-1 flex-col items-start gap-2">
          <Badge>{SCORE_LABELS[scoreLevel(scores.overall)].label}</Badge>
          {summary && <p className="font-body text-body-md">{summary}</p>}
        </div>
      </div>
      <div className="rounded-md border border-outline bg-surface-container p-gutter-md text-on-surface">
        <h2 className="font-title text-title-md">5 tiêu chí</h2>
        <ul className="mt-gutter-sm flex flex-col gap-gutter-md">
          {scores.criteria.map((c) => (
            <li key={c.key} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-label text-label-lg">{CRITERIA[c.key]}</h3>
                <ScoreBadge score={c.score} />
              </div>
              <Bar value={c.score} max={4} className={BAR[c.score]} />
              <p className="font-body text-body-sm text-on-surface-variant">{c.reason}</p>
            </li>
          ))}
        </ul>
      </div>
      <p className="font-body text-body-sm">
        Thang: 1 chưa đạt · 2 cần cải thiện · 3 đạt · 4 tốt. “Dễ đọc bằng máy” tính theo quy tắc cố định, không phải điểm của phần mềm
        tuyển dụng thật.
      </p>
    </section>
  );
}

/** Đối chiếu yêu cầu trong JD với chữ CV (mục 14). Số yêu cầu, không phải phần trăm. */
export function JobMatchCard({ match }: { match: JobMatch }) {
  const total = match.matched.length + match.missing.length;
  return (
    <Card aria-labelledby="so-khop-jd" className="flex flex-col gap-gutter-md p-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="so-khop-jd" className="font-headline text-headline-md text-on-surface">
          So khớp với JD
        </h2>
        {total > 0 && <Badge tone={match.missing.length === 0 ? 'success' : 'accent'}>{`Đạt ${match.matched.length}/${total} yêu cầu`}</Badge>}
      </div>
      {total > 0 ? (
        <Bar value={match.matched.length} max={total} className="bg-accent" />
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">
          Không tìm thấy yêu cầu nào đối chiếu được trong JD này. Dán đủ phần yêu cầu kỹ năng rồi chấm lại nhé.
        </p>
      )}
      <Terms label="Yêu cầu đã có trong CV" terms={match.matched} icon="check" tone="bg-success-container text-on-success-container" />
      <Terms label="Kỹ năng còn thiếu trong CV" terms={match.missing} icon="close" tone="bg-error-container text-on-error-container" />
      <Terms label="Từ khóa nên thêm" terms={match.keywords} icon="add" tone="bg-accent-container text-on-accent-container" />
      {match.missing.length + match.keywords.length > 0 && (
        <p className="font-body text-body-sm text-on-surface-variant">
          Tìm theo từ khóa trong chữ CV. Chỉ thêm nếu bạn thật sự biết: người phỏng vấn sẽ hỏi tới.
        </p>
      )}
    </Card>
  );
}

function Terms({ label, terms, icon, tone }: { label: string; terms: string[]; icon: string; tone: string }): ReactNode {
  if (terms.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-label text-label-lg text-on-surface">{label}</h3>
      <ul aria-label={label} className="flex flex-wrap gap-2">
        {terms.map((t) => (
          <li key={t} className={cn('inline-flex max-w-full items-center gap-1 rounded-sm px-2 py-1 font-label text-label-sm', tone)}>
            <Icon name={icon} className="text-label-lg" />
            <span className="min-w-0 break-words">{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Thanh mức; số đã có dạng chữ bên cạnh nên ẩn với trình đọc màn hình. */
function Bar({ value, max, className }: { value: number; max: number; className: string }) {
  return (
    <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-surface-container-low">
      <div className={cn('h-full rounded-full', className)} style={{ width: `${(value / max) * 100}%` }} />
    </div>
  );
}
