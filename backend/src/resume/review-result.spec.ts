import { findQuote, MAX_REVIEW_ITEMS, normalizeReview, REVIEW_CATEGORIES } from './review-result.js';

const CV = [
  'Nguyễn Văn A - Backend Developer',
  'Tham gia phát triển hệ thống thanh toán nội bộ bằng Go và PostgreSQL.',
  'Tối ưu truy vấn   cơ sở dữ liệu giúp giảm thời gian phản hồi API.',
  'Xây dựng RESTful API cho ứng dụng quản lý kho bằng Node.js, Express và PosgreSQL.',
].join('\n');

const item = (category: string, quote: string) => ({ category, quote, problem: 'Câu chưa rõ bạn làm gì.', suggestion: 'Nêu rõ phần bạn làm.' });

describe('findQuote: câu trích phải có thật trong CV', () => {
  it('khớp nguyên văn', () => {
    expect(findQuote(CV, 'Tham gia phát triển hệ thống thanh toán nội bộ')).toBe('Tham gia phát triển hệ thống thanh toán nội bộ');
  });

  it('khác khoảng trắng vẫn khớp; trả đúng đoạn như trong CV', () => {
    expect(findQuote(CV, 'Tối ưu truy vấn cơ sở dữ liệu')).toBe('Tối ưu truy vấn   cơ sở dữ liệu');
    expect(findQuote(CV, '  Tham gia phát triển\nhệ thống  ')).toBe('Tham gia phát triển hệ thống');
  });

  it('câu AI tự viết lại, đổi chữ hoặc rỗng → null', () => {
    expect(findQuote(CV, 'Tham gia phát triển hệ thống thanh toán bằng Go')).toBeNull();
    expect(findQuote(CV, 'tham gia phát triển')).toBeNull();
    expect(findQuote(CV, '   ')).toBeNull();
  });

  it('ký tự đặc biệt của regex trong câu không gây lỗi', () => {
    expect(findQuote('Dùng C++ (STL) và .NET [3 năm]?', 'C++ (STL) và .NET [3 năm]?')).toBe('C++ (STL) và .NET [3 năm]?');
  });

  it('dấu tiếng Việt dạng tổ hợp (NFD) vẫn khớp với dạng dựng sẵn (NFC)', () => {
    const nfd = 'Tối ưu truy vấn'.normalize('NFD');
    expect(findQuote(`Dòng 1\n${nfd} SQL`, 'Tối ưu truy vấn')).not.toBeNull();
  });
});

describe('normalizeReview', () => {
  it('giữ góp ý hợp lệ, bỏ câu trích không có trong CV', () => {
    const r = normalizeReview(
      {
        summary: 'CV rõ ràng, nên thêm số liệu.',
        items: [
          item('VAGUE', 'Tham gia phát triển hệ thống thanh toán nội bộ'),
          item('MISSING_METRIC', 'Tối ưu truy vấn cơ sở dữ liệu giúp giảm thời gian phản hồi API'),
          item('TYPO', 'PosgreSQL'),
          item('VAGUE', 'Một câu không hề có trong CV'),
        ],
      },
      CV,
      false,
    );
    expect(r).not.toBeNull();
    expect(r?.summary).toBe('CV rõ ràng, nên thêm số liệu.');
    expect(r?.items.map((i) => [i.category, i.quote])).toEqual([
      ['VAGUE', 'Tham gia phát triển hệ thống thanh toán nội bộ'],
      ['MISSING_METRIC', 'Tối ưu truy vấn   cơ sở dữ liệu giúp giảm thời gian phản hồi API'],
      ['TYPO', 'PosgreSQL'],
    ]);
  });

  it('không có JD thì bỏ mục JD_MISMATCH; có JD thì giữ', () => {
    const raw = { summary: '', items: [item('JD_MISMATCH', 'Node.js, Express'), item('VAGUE', 'Tham gia phát triển')] };
    expect(normalizeReview(raw, CV, false)?.items.map((i) => i.category)).toEqual(['VAGUE']);
    expect(normalizeReview(raw, CV, true)?.items.map((i) => i.category)).toEqual(['JD_MISMATCH', 'VAGUE']);
  });

  it('bỏ mục trùng (cùng loại, cùng câu), loại lạ, trường sai kiểu hoặc quá dài; tối đa 20 mục', () => {
    const many = Array.from({ length: 30 }, (_, i) => item(i % 2 ? 'VAGUE' : 'TYPO', `Tham gia phát triển hệ thống ${'x'.repeat(0)}`.slice(0, 10 + (i % 20))));
    const r = normalizeReview(
      {
        summary: 'x'.repeat(500),
        items: [
          item('VAGUE', 'Tham gia phát triển'),
          item('VAGUE', 'Tham  gia phát triển'),
          item('LẠ', 'Tham gia phát triển'),
          { category: 'VAGUE', quote: 'Tham gia', problem: 1, suggestion: 'x' },
          { ...item('TYPO', 'PosgreSQL'), suggestion: 'y'.repeat(401) },
          'không phải object',
          ...many,
        ],
      },
      CV,
      false,
    );
    expect(r?.summary).toHaveLength(400);
    expect(r?.items.filter((i) => i.category === 'VAGUE' && i.quote === 'Tham gia phát triển')).toHaveLength(1);
    expect(r?.items.some((i) => i.suggestion.length > 400)).toBe(false);
    expect(r?.items.length).toBeLessThanOrEqual(MAX_REVIEW_ITEMS);
    expect(MAX_REVIEW_ITEMS).toBe(20);
  });

  it('sai khung (không phải object, thiếu items, items không phải mảng, summary sai kiểu) → null để thử lại', () => {
    expect(normalizeReview(null, CV, false)).toBeNull();
    expect(normalizeReview([], CV, false)).toBeNull();
    expect(normalizeReview({ summary: 'a' }, CV, false)).toBeNull();
    expect(normalizeReview({ summary: 'a', items: {} }, CV, false)).toBeNull();
    expect(normalizeReview({ summary: 1, items: [] }, CV, false)).toBeNull();
  });

  it('kết quả không có trường điểm nào, kể cả khi AI tự thêm', () => {
    const r = normalizeReview({ summary: 'a', score: 72, atsScore: 80, items: [{ ...item('VAGUE', 'Tham gia'), score: 3 }] }, CV, false);
    expect(JSON.stringify(r)).not.toMatch(/score/i);
    expect(Object.keys(r ?? {})).toEqual(['summary', 'items']);
    expect(Object.keys(r?.items[0] ?? {})).toEqual(['category', 'quote', 'problem', 'suggestion']);
  });

  it('danh sách loại', () => {
    expect(REVIEW_CATEGORIES).toEqual(['VAGUE', 'TYPO', 'MISSING_METRIC', 'JD_MISMATCH']);
  });
});
