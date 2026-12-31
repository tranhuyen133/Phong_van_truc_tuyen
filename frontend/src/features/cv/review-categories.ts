import type { BadgeTone } from '@/components/ui/badge';
import type { ReviewCategory } from '@/lib/api';

/** Tên và màu từng loại góp ý (chỉ token). Thứ tự = thứ tự nhãn đếm ở đầu trang. */
export const CATEGORIES: { key: ReviewCategory; label: string; tone: BadgeTone; mark: string }[] = [
  { key: 'VAGUE', label: 'Câu mơ hồ', tone: 'accent', mark: 'bg-accent-container text-on-accent-container' },
  { key: 'TYPO', label: 'Lỗi chính tả', tone: 'error', mark: 'bg-error-container text-on-error-container' },
  { key: 'MISSING_METRIC', label: 'Thiếu số liệu', tone: 'primary', mark: 'bg-primary-container text-on-primary-container' },
  { key: 'JD_MISMATCH', label: 'Không khớp JD', tone: 'neutral', mark: 'bg-surface-container-low text-on-surface' },
];
export const CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<ReviewCategory, (typeof CATEGORIES)[number]>;
