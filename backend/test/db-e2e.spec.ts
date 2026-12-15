import { describe, expect, it } from 'vitest';
import { assertTestDatabaseUrl, testDatabaseUrl } from './db-e2e.js';

/** R2 (specs/chuan-bi-ra-mat): e2e chạy trên DB `<tên>_test`, không bao giờ trên DB dev. */
describe('testDatabaseUrl', () => {
  it('thêm đuôi _test vào tên DB, giữ user, mật khẩu, máy chủ, cổng, tham số', () => {
    const url = testDatabaseUrl('postgresql://app:mat-khau@localhost:5432/interview?schema=public');
    const u = new URL(url);
    expect(u.pathname).toBe('/interview_test');
    expect(u.username).toBe('app');
    expect(u.password).toBe('mat-khau');
    expect(u.host).toBe('localhost:5432');
    expect(u.searchParams.get('schema')).toBe('public');
  });

  it('tên đã có đuôi _test thì giữ nguyên (không thành _test_test)', () => {
    expect(new URL(testDatabaseUrl('postgresql://ci:x@localhost:5432/ci_test')).pathname).toBe('/ci_test');
  });

  it('CI: ci → ci_test', () => {
    expect(new URL(testDatabaseUrl('postgresql://ci:x@localhost:5432/ci')).pathname).toBe('/ci_test');
  });

  it('URL không có tên DB hoặc không phải postgres → lỗi, không đoán', () => {
    expect(() => testDatabaseUrl('postgresql://app:x@localhost:5432/')).toThrow(/tên DB/);
    expect(() => testDatabaseUrl('mysql://app:x@localhost/interview')).toThrow(/postgres/i);
    expect(() => testDatabaseUrl('khong-phai-url')).toThrow();
  });

  it('thông báo lỗi không chứa mật khẩu', () => {
    try {
      testDatabaseUrl('postgresql://app:bi-mat-123@localhost:5432/');
    } catch (e) {
      expect(String(e)).not.toContain('bi-mat-123');
    }
  });
});

describe('assertTestDatabaseUrl', () => {
  it('tên DB kết thúc _test → cho qua', () => {
    expect(() => assertTestDatabaseUrl('postgresql://app:x@localhost:5432/interview_test')).not.toThrow();
  });

  it('DB dev (không có đuôi _test) → chặn, nêu tên DB, không lộ mật khẩu', () => {
    expect(() => assertTestDatabaseUrl('postgresql://app:bi-mat@localhost:5432/interview')).toThrow(/interview.*_test/);
    try {
      assertTestDatabaseUrl('postgresql://app:bi-mat@localhost:5432/interview');
    } catch (e) {
      expect(String(e)).not.toContain('bi-mat');
    }
  });

  it('tên chỉ chứa "test" ở giữa (interview_testing, test_interview) → vẫn chặn', () => {
    expect(() => assertTestDatabaseUrl('postgresql://app:x@localhost:5432/interview_testing')).toThrow();
    expect(() => assertTestDatabaseUrl('postgresql://app:x@localhost:5432/test_interview')).toThrow();
  });

  it('không có URL → chặn', () => {
    expect(() => assertTestDatabaseUrl(undefined)).toThrow(/DATABASE_URL/);
  });
});
