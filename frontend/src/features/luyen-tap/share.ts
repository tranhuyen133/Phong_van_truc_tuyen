import type { Feedback } from '@/lib/api';
import { formatScore, levelLabel } from './format';

/**
 * Đoạn chữ để chia sẻ kết quả (spec goc-luyen-tap): chỉ vị trí, điểm tổng và điểm từng tiêu chí.
 * Không đưa câu trả lời, câu trích, nhận xét, code hay lời giải vào đây.
 */
export function shareText(fb: Feedback): string {
  return [
    `Kết quả luyện phỏng vấn với AI: ${fb.trackName} · ${levelLabel(fb.level)}`,
    `Điểm tổng: ${formatScore(fb.averageScore)}/4`,
    ...fb.ratings.map((r) => `- ${r.name}: ${r.score}/4`),
  ].join('\n');
}

/** Mở bảng chia sẻ của máy nếu có, không thì chép vào bộ nhớ tạm. `cancelled`: người dùng tự đóng bảng chia sẻ. */
export async function shareOrCopy(text: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Bảng chia sẻ không dùng được: thử chép.
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
