import { MAX_LETTER, normalizeLetter } from './cover-letter.js';

// specs/thu-xin-viec (FR-41): khuôn kết quả AI.
describe('normalizeLetter (FR-41)', () => {
  it('trả thư đã cắt khoảng trắng hai đầu; giữ xuống dòng bên trong', () => {
    expect(normalizeLetter({ letter: '  Kính gửi [Tên công ty],\n\nTôi là [Họ và tên].  ' })).toBe('Kính gửi [Tên công ty],\n\nTôi là [Họ và tên].');
  });

  it('sai khuôn → null (để thử lại): không phải object, mảng, thiếu letter, không phải chuỗi, rỗng, quá dài', () => {
    for (const bad of [null, 'thư', [], {}, { letter: 5 }, { letter: '   ' }, { letter: 'x'.repeat(MAX_LETTER + 1) }]) {
      expect(normalizeLetter(bad)).toBeNull();
    }
    expect(normalizeLetter({ letter: 'x'.repeat(MAX_LETTER) })).toHaveLength(MAX_LETTER);
  });
});
