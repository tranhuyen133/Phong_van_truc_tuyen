import { lastDaysVn, streaks, summarize, vnDate } from './progress.calc.js';

describe('vnDate: ngày theo giờ Việt Nam (UTC+7)', () => {
  it('23:30 giờ VN vẫn là ngày đó; 17:00 UTC đã sang ngày hôm sau ở VN', () => {
    expect(vnDate(new Date('2026-12-12T16:30:00Z'))).toBe('2026-12-12'); // 23:30 VN
    expect(vnDate(new Date('2026-12-12T17:00:00Z'))).toBe('2026-12-13'); // 00:00 VN
  });
});

describe('lastDaysVn', () => {
  it('trả n ngày liên tiếp, cũ → mới, kết thúc ở hôm nay (giờ VN)', () => {
    const days = lastDaysVn(3, new Date('2026-12-01T18:00:00Z')); // 01:00 ngày 02/12 VN
    expect(days).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']);
  });
});

describe('streaks: chuỗi ngày luyện liên tục', () => {
  it('hôm nay chưa luyện nhưng hôm qua và hôm kia có → chuỗi hiện tại 2 (chưa đứt đến hết ngày)', () => {
    expect(streaks(['2026-12-10', '2026-12-11'], '2026-12-12')).toEqual({ current: 2, longest: 2 });
  });

  it('có luyện hôm nay → tính cả hôm nay', () => {
    expect(streaks(['2026-12-11', '2026-12-12'], '2026-12-12').current).toBe(2);
  });

  it('nghỉ 1 ngày ở giữa → chuỗi bắt đầu lại; chuỗi dài nhất giữ lại', () => {
    const r = streaks(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06'], '2026-12-06');
    expect(r).toEqual({ current: 2, longest: 3 });
  });

  it('lần cuối luyện cách đây 2 ngày → chuỗi hiện tại 0', () => {
    expect(streaks(['2026-12-10'], '2026-12-12')).toEqual({ current: 0, longest: 1 });
  });

  it('không có ngày nào → 0', () => {
    expect(streaks([], '2026-12-12')).toEqual({ current: 0, longest: 0 });
  });
});

describe('summarize: tóm tắt theo tiêu chí', () => {
  const keys = ['problem_solving', 'fundamentals', 'communication'];
  const pt = (a: number | null, b: number | null, c: number | null) => ({
    scores: { problem_solving: a, fundamentals: b, communication: c },
  });

  it('change = buổi mới nhất − buổi cũ nhất trong khoảng; latest là điểm buổi mới nhất', () => {
    const s = summarize(keys, [pt(2, 2, 3), pt(3, 2, 3), pt(4, 1, 3)]);
    expect(s.perCriterion).toEqual([
      { key: 'problem_solving', latest: 4, change: 2 },
      { key: 'fundamentals', latest: 1, change: -1 },
      { key: 'communication', latest: 3, change: 0 },
    ]);
  });

  it('mạnh nhất / yếu nhất theo trung bình 3 buổi gần nhất (bỏ buổi cũ hơn)', () => {
    // Buổi đầu fundamentals 4 nhưng nằm ngoài 3 buổi gần nhất.
    const s = summarize(keys, [pt(1, 4, 2), pt(3, 1, 2), pt(3, 2, 2), pt(4, 1, 3)]);
    expect(s.strongest).toBe('problem_solving');
    expect(s.weakest).toBe('fundamentals');
  });

  it('tiêu chí thiếu điểm (null) thì bỏ qua khi tính, không coi là 0', () => {
    const s = summarize(keys, [pt(2, null, 3), pt(3, 2, 3)]);
    expect(s.perCriterion[1]).toEqual({ key: 'fundamentals', latest: 2, change: 0 });
  });

  it('không có buổi nào → không có mạnh/yếu', () => {
    const s = summarize(keys, []);
    expect(s).toEqual({ perCriterion: [], strongest: null, weakest: null });
  });
});
