import { SessionLocks } from './session-locks.js';

// FR-07 spec Q2: khóa theo buổi trong bộ nhớ tiến trình, dùng chung cho /opening, answers và chấm ở /end.
describe('SessionLocks', () => {
  it('lấy được khóa buổi chưa ai giữ; lần lấy thứ hai trả null cho tới khi nhả', () => {
    const locks = new SessionLocks();
    const release = locks.acquire('s1');
    expect(release).toEqual(expect.any(Function));
    expect(locks.acquire('s1')).toBeNull();
    release!();
    const again = locks.acquire('s1');
    expect(again).toEqual(expect.any(Function));
  });

  it('các buổi khác nhau không chặn nhau', () => {
    const locks = new SessionLocks();
    expect(locks.acquire('s1')).not.toBeNull();
    expect(locks.acquire('s2')).not.toBeNull();
  });

  it('nhả hai lần không nhả nhầm khóa của người giữ sau', () => {
    const locks = new SessionLocks();
    const first = locks.acquire('s1')!;
    first();
    const second = locks.acquire('s1')!;
    first(); // nhả lại lần nữa: không được mở khóa của `second`
    expect(locks.acquire('s1')).toBeNull();
    second();
    expect(locks.acquire('s1')).not.toBeNull();
  });
});
