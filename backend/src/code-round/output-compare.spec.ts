import { sameOutput, testStatus } from './output-compare.js';

describe('so output với đáp án (spec vong-code)', () => {
  it('bỏ khoảng trắng cuối dòng và dòng trống cuối; còn lại khớp chính xác', () => {
    expect(sameOutput('3\n', '3')).toBe(true);
    expect(sameOutput('1 2  \n3\t\n\n\n', '1 2\n3')).toBe(true);
    expect(sameOutput('\r\n3\r\n', '\n3')).toBe(true);
    expect(sameOutput(' 3', '3')).toBe(false);
    expect(sameOutput('3\n\n4', '3\n4')).toBe(false);
    expect(sameOutput('YES', 'yes')).toBe(false);
    expect(sameOutput('', '')).toBe(true);
  });

  it('trạng thái test: chạy xong thì Đạt/Sai theo output; lỗi chạy giữ nguyên trạng thái của runner', () => {
    const r = { stdout: '3\n', stderr: '', timeMs: 1, truncated: false };
    expect(testStatus({ ...r, status: 'OK' }, '3')).toBe('PASSED');
    expect(testStatus({ ...r, status: 'OK' }, '4')).toBe('WRONG_ANSWER');
    expect(testStatus({ ...r, status: 'TIMEOUT' }, '3')).toBe('TIMEOUT');
    expect(testStatus({ ...r, status: 'RUNTIME_ERROR' }, '3')).toBe('RUNTIME_ERROR');
    expect(testStatus({ ...r, status: 'OUTPUT_LIMIT' }, '3')).toBe('OUTPUT_LIMIT');
  });
});
