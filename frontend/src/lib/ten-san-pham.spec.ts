import { describe, expect, it } from 'vitest';
import { TEN_SAN_PHAM, tieuDeTrang } from './ten-san-pham';

describe('tên sản phẩm dùng chung', () => {
  it('tên hiển thị là "Luyện phỏng vấn với AI"', () => {
    expect(TEN_SAN_PHAM).toBe('Luyện phỏng vấn với AI');
  });

  it('mẫu tiêu đề tab: "<trang> — <tên sản phẩm>"', () => {
    expect(tieuDeTrang.template).toBe('%s — Luyện phỏng vấn với AI');
    expect(tieuDeTrang.default).toBe('Luyện phỏng vấn với AI');
  });
});
