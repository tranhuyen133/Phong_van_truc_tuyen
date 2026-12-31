import { ResumeUploadLimiter } from './resume-upload-limiter.js';

describe('ResumeUploadLimiter', () => {
  it('cho đủ N lần trong một giờ, lần sau bị chặn, qua một giờ lại được', () => {
    let t = 0;
    const l = new ResumeUploadLimiter(2, () => t);
    expect(l.take('u')).toBe(true);
    expect(l.take('u')).toBe(true);
    expect(l.take('u')).toBe(false);
    expect(l.take('khac')).toBe(true);
    t = 60 * 60 * 1000 + 1;
    expect(l.take('u')).toBe(true);
  });
});
