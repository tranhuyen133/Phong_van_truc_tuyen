import type { Rating, ScoreContext, ScoreResult, TurnContext, TurnResult } from './ai.types.js';

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

/** Kiểm tra lượt AI trả về; null = sai khuôn hoặc hành động không được phép. */
// TAM-FR07: xóa ở PR C — kiểm khuôn lượt hỏi JSON cũ.
export function parseTurn(json: unknown, ctx: TurnContext): TurnResult | null {
  if (!isObject(json) || !nonEmpty(json.text)) return null;
  const action = json.action;
  if (action !== 'FOLLOW_UP' && action !== 'NEXT_QUESTION' && action !== 'CLOSE') return null;
  if (!ctx.allowedActions.includes(action)) return null;
  return { action, text: json.text.trim() };
}

/** Kiểm tra nhận xét: đủ đúng các tiêu chí, điểm 1–4, đúng 3 việc cần cải thiện. */
export function parseScore(json: unknown, ctx: ScoreContext): ScoreResult | null {
  if (!isObject(json) || !Array.isArray(json.ratings)) return null;
  const { strengths, improvements } = json;
  if (!Array.isArray(strengths) || !strengths.every(nonEmpty)) return null;
  if (!Array.isArray(improvements) || improvements.length !== 3 || !improvements.every(nonEmpty)) return null;

  const ratings: Rating[] = [];
  for (const r of json.ratings as unknown[]) {
    if (!isObject(r) || !nonEmpty(r.criterionKey) || !nonEmpty(r.reason) || typeof r.evidence !== 'string') return null;
    const s = r.score;
    if (s !== 1 && s !== 2 && s !== 3 && s !== 4) return null;
    ratings.push({ criterionKey: r.criterionKey, score: s, reason: r.reason, evidence: r.evidence });
  }
  // Thứ tự cấu hình; so khớp trên bản sao đã sắp xếp để không làm đổi thứ tự này.
  const order = ctx.criteria.map((c) => c.key);
  const want = [...order].sort();
  const got = ratings.map((r) => r.criterionKey).sort();
  if (want.length !== got.length || want.some((k, i) => k !== got[i])) return null;
  ratings.sort((a, b) => order.indexOf(a.criterionKey) - order.indexOf(b.criterionKey));
  return { ratings, strengths: strengths as string[], improvements: improvements as string[] };
}
