import { generateBackupCodes, hashBackupCode, normalizeBackupCode } from './backup-codes.js';

describe('Mã dự phòng', () => {
  it('10 mã dạng XXXX-XXXX, không trùng, không có 0/O/1/I', () => {
    const codes = generateBackupCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) {
      expect(c).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      expect(c).not.toMatch(/[01OI]/);
    }
  });

  it('chuẩn hóa: bỏ khoảng trắng, gạch; không phân biệt hoa thường', () => {
    expect(normalizeBackupCode(' abcd-efgh ')).toBe('ABCDEFGH');
    expect(normalizeBackupCode('AB CD EF GH')).toBe('ABCDEFGH');
    expect(hashBackupCode('abcd-efgh')).toBe(hashBackupCode('ABCDEFGH'));
    expect(hashBackupCode('ABCDEFGH')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashBackupCode('ABCDEFGH')).not.toBe(hashBackupCode('ABCDEFGJ'));
  });
});
