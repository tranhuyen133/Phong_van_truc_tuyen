import { base32Decode, base32Encode, generateSecret, hotp, matchStep, otpauthUrl, stepOf, totpAt } from './totp.js';

/** RFC 6238 phụ lục B, SHA-1, khóa ASCII "12345678901234567890". Mã 8 số; 6 số là 6 chữ số cuối. */
const RFC_KEY = Buffer.from('12345678901234567890', 'ascii');
const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const VECTORS: Array<[number, string]> = [
  [59, '94287082'],
  [1111111109, '07081804'],
  [1111111111, '14050471'],
  [1234567890, '89005924'],
  [2000000000, '69279037'],
  [20000000000, '65353130'],
];

describe('TOTP (RFC 6238)', () => {
  it('base32 hai chiều và đúng chuỗi chuẩn', () => {
    expect(base32Encode(RFC_KEY)).toBe(RFC_SECRET);
    expect(base32Decode(RFC_SECRET).equals(RFC_KEY)).toBe(true);
    expect(base32Decode('gezd gnbv-gy3t qojq gezd gnbv gy3t qojq').equals(RFC_KEY)).toBe(true);
    expect(() => base32Decode('ABC1')).toThrow();
  });

  it.each(VECTORS)('vector chuẩn ở T=%i giây', (seconds, expected) => {
    expect(hotp(RFC_KEY, Math.floor(seconds / 30), 8)).toBe(expected);
    expect(totpAt(RFC_SECRET, seconds * 1000)).toBe(expected.slice(-6));
  });

  it('nhận lệch ±1 chu kỳ, không nhận ±2; trả về chu kỳ khớp', () => {
    const now = 1234567890 * 1000;
    const step = stepOf(now);
    expect(matchStep(RFC_SECRET, totpAt(RFC_SECRET, now), now, null)).toBe(step);
    expect(matchStep(RFC_SECRET, totpAt(RFC_SECRET, now - 30_000), now, null)).toBe(step - 1);
    expect(matchStep(RFC_SECRET, totpAt(RFC_SECRET, now + 30_000), now, null)).toBe(step + 1);
    expect(matchStep(RFC_SECRET, totpAt(RFC_SECRET, now - 60_000), now, null)).toBeNull();
    expect(matchStep(RFC_SECRET, totpAt(RFC_SECRET, now + 60_000), now, null)).toBeNull();
  });

  it('không nhận mã của chu kỳ đã dùng hoặc cũ hơn', () => {
    const now = 1234567890 * 1000;
    const step = stepOf(now);
    expect(matchStep(RFC_SECRET, totpAt(RFC_SECRET, now), now, step)).toBeNull();
    expect(matchStep(RFC_SECRET, totpAt(RFC_SECRET, now - 30_000), now, step - 1)).toBeNull();
    expect(matchStep(RFC_SECRET, totpAt(RFC_SECRET, now), now, step - 1)).toBe(step);
  });

  it('mã không phải 6 chữ số thì không khớp', () => {
    const now = 59_000;
    expect(matchStep(RFC_SECRET, '', now, null)).toBeNull();
    expect(matchStep(RFC_SECRET, '28708', now, null)).toBeNull();
    expect(matchStep(RFC_SECRET, '2870822', now, null)).toBeNull();
    expect(matchStep(RFC_SECRET, '28708a', now, null)).toBeNull();
    expect(matchStep(RFC_SECRET, ' 287082 ', now, null)).toBe(stepOf(now));
  });

  it('khóa mới 20 byte, mỗi lần một khác; link otpauth đúng định dạng', () => {
    const a = generateSecret();
    expect(base32Decode(a)).toHaveLength(20);
    expect(generateSecret()).not.toBe(a);
    const url = new URL(otpauthUrl(RFC_SECRET, 'lan@test.vn', 'Luyện PV'));
    expect(url.protocol).toBe('otpauth:');
    expect(url.host).toBe('totp');
    expect(decodeURIComponent(url.pathname)).toBe('/Luyện PV:lan@test.vn');
    expect(url.searchParams.get('secret')).toBe(RFC_SECRET);
    expect(url.searchParams.get('issuer')).toBe('Luyện PV');
    expect(url.searchParams.get('digits')).toBe('6');
    expect(url.searchParams.get('period')).toBe('30');
  });
});
