import { plain } from './plain-text.js';

describe('plain', () => {
  it('bỏ dấu tiếng Việt (cả đ), viết thường', () => {
    expect(plain('Nguyễn Đức LÂN')).toBe('nguyen duc lan');
    expect(plain('lan@vd.vn')).toBe('lan@vd.vn');
  });
});
