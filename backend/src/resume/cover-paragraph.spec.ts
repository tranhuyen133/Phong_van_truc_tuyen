import { hidePersonal, normalizeParagraph, restorePersonal } from './cover-paragraph.js';

// specs/cv-day-du, mục 17–18: viết lại một đoạn; họ tên và liên hệ không gửi AI.
const contact = { email: 'lan@vidu.test', phone: '0900 000 001', location: 'Hà Nội', link: 'github.com/lan-tran' };

describe('hidePersonal / restorePersonal', () => {
  it('ẩn họ tên, email, điện thoại, link rồi trả lại đúng chữ cũ', () => {
    const text = 'Tôi là Trần Thị Lan.\nTRẦN THỊ LAN · lan@vidu.test · 0900 000 001 · github.com/lan-tran · khac@vidu.test';
    const h = hidePersonal(text, ['Trần Thị Lan', 'Lan'], contact);
    expect(h.text).not.toMatch(/Lan\b|vidu|0900|lan-tran/i);
    expect(h.text).toContain('[Họ và tên]');
    expect(restorePersonal(h.text, h.hidden)).toBe(text);
  });

  it('tên ngắn không ẩn nhầm giữa một từ khác; tên trống thì bỏ qua', () => {
    expect(hidePersonal('An toàn lao động tại Lanmark', ['Lan', ''], contact).text).toBe('An toàn lao động tại Lanmark');
  });
});

describe('normalizeParagraph', () => {
  it('gộp dòng trống thành một đoạn, cắt khoảng trắng', () => {
    expect(normalizeParagraph({ paragraph: '  Câu một.\n\nCâu hai. ' }, [])).toBe('Câu một.\nCâu hai.');
  });

  it('sai khuôn, rỗng, quá dài, hoặc làm mất chỗ họ tên → null', () => {
    expect(normalizeParagraph(null, [])).toBeNull();
    expect(normalizeParagraph({ paragraph: ' ' }, [])).toBeNull();
    expect(normalizeParagraph({ paragraph: 'x'.repeat(2001) }, [])).toBeNull();
    const hidden = [{ mark: '[Họ và tên]', value: 'Lan' }];
    expect(normalizeParagraph({ paragraph: 'Tôi là ai.' }, hidden)).toBeNull();
    expect(normalizeParagraph({ paragraph: 'Tôi là [Họ và tên].' }, hidden)).toBe('Tôi là [Họ và tên].');
  });
});
