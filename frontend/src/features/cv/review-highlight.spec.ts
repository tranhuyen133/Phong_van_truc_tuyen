import { describe, expect, it } from 'vitest';
import { markOwners, splitHighlights } from './review-highlight';

const TEXT = 'Tham gia phát triển hệ thống. Tối ưu truy vấn SQL. Viết test.';

describe('splitHighlights: tách chữ CV thành đoạn thường và đoạn được góp ý', () => {
  it('đánh dấu đúng vị trí, giữ nguyên toàn bộ chữ', () => {
    const parts = splitHighlights(TEXT, ['Tối ưu truy vấn SQL', 'Tham gia phát triển']);
    expect(parts.map((p) => p.text).join('')).toBe(TEXT);
    expect(parts).toEqual([
      { text: 'Tham gia phát triển', item: 1 },
      { text: ' hệ thống. ', item: null },
      { text: 'Tối ưu truy vấn SQL', item: 0 },
      { text: '. Viết test.', item: null },
    ]);
  });

  it('câu không tìm thấy bị bỏ qua; câu chồng lên đoạn đã đánh dấu thì không đánh dấu lần nữa', () => {
    const parts = splitHighlights(TEXT, ['Tham gia phát triển hệ thống', 'phát triển', 'không có']);
    expect(parts.filter((p) => p.item !== null)).toEqual([{ text: 'Tham gia phát triển hệ thống', item: 0 }]);
    expect(parts.map((p) => p.text).join('')).toBe(TEXT);
  });

  it('không có góp ý → một đoạn thường', () => {
    expect(splitHighlights(TEXT, [])).toEqual([{ text: TEXT, item: null }]);
  });
});

describe('markOwners: góp ý nào nằm ở câu tô nào', () => {
  it('trùng câu hoặc chồng lên câu đã tô thì dùng chung câu đó; không có trong CV thì null', () => {
    expect(markOwners('Dùng Go và Redis.', ['Dùng Go', 'Dùng Go', 'Go và Redis', 'Kafka', ''])).toEqual([0, 0, 0, null, null]);
    expect(markOwners('Dùng Go và Redis.', ['Redis', 'Dùng Go'])).toEqual([0, 1]);
  });
});
