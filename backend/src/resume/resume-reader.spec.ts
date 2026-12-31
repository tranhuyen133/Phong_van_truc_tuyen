import { withTimeout } from './resume-reader.js';

describe('withTimeout (đọc CV không được treo request)', () => {
  it('xong trước hạn → trả kết quả', async () => {
    await expect(withTimeout(Promise.resolve('ok'), 50)).resolves.toBe('ok');
  });
  it('quá hạn → ném lỗi ResumeReadTimeout', async () => {
    await expect(withTimeout(new Promise(() => undefined), 20)).rejects.toThrow('ResumeReadTimeout');
  });
});
