import type { AdminCriterion, CriterionScope, TrackLevel } from '@/lib/api';

/** Luật bật vị trí (khớp backend): chỉ tính tiêu chí hỏi đáp (ALL/VERBAL) đang bật. */
export const MIN_ACTIVE_CRITERIA = 3;
export const MAX_ACTIVE_CRITERIA = 8;

export const LEVELS: { value: TrackLevel; label: string }[] = [
  { value: 'intern', label: 'Intern' },
  { value: 'fresher', label: 'Fresher' },
  { value: 'junior', label: 'Junior' },
  { value: 'middle', label: 'Middle' },
  { value: 'senior', label: 'Senior' },
];

export function levelLabel(level: string): string {
  return LEVELS.find((l) => l.value === level)?.label ?? level;
}

export const SCOPE_LABEL: Record<CriterionScope, string> = {
  ALL: 'Mọi buổi',
  VERBAL: 'Hỏi đáp',
  VOICE: 'Giọng nói',
  CODE: 'Vòng code',
};

export function countedActive(criteria: Pick<AdminCriterion, 'appliesTo' | 'active'>[]): number {
  return criteria.filter((c) => c.active && (c.appliesTo === 'ALL' || c.appliesTo === 'VERBAL')).length;
}

/** Lý do chưa bật được vị trí; null khi bật được hoặc vị trí đang bật. */
export function activationBlock(track: { active: boolean; criteria: Pick<AdminCriterion, 'appliesTo' | 'active'>[] }): string | null {
  if (track.active) return null;
  const n = countedActive(track.criteria);
  return n < MIN_ACTIVE_CRITERIA ? `Cần ít nhất ${MIN_ACTIVE_CRITERIA} tiêu chí hỏi đáp đang bật (hiện có ${n}).` : null;
}

/** Đổi chỗ phần tử `index` với hàng xóm theo `delta` (-1 lên, +1 xuống); ra ngoài mép thì giữ nguyên. */
export function moveId(ids: string[], index: number, delta: -1 | 1): string[] {
  const j = index + delta;
  if (j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}
