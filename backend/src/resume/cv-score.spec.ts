import {
  AI_CRITERIA,
  matchJob,
  machineScore,
  mentions,
  normalizeCriteria,
  normalizeRequirements,
  overallScore,
  type Requirement,
} from './cv-score.js';
import { detailsFromFlat } from './resume-details.js';
import { EMPTY_EXTRACTED } from './resume-text.js';

// specs/cv-day-du, GĐ 2: điểm 1–4 theo tiêu chí và so khớp JD (hàm thuần).
const four = (over: Record<string, unknown> = {}) => AI_CRITERIA.map((key) => ({ key, score: 3, reason: `Lý do ${key}`, ...over }));

describe('normalizeCriteria', () => {
  it('đủ 4 tiêu chí của AI, xếp đúng thứ tự, chỉ giữ trường đã biết', () => {
    const r = normalizeCriteria([...four({ thua: 1 })].reverse());
    expect(r).toEqual(four());
  });

  it.each([
    ['điểm 5', four({ score: 5 })],
    ['điểm 0', four({ score: 0 })],
    ['điểm lẻ', four({ score: 2.5 })],
    ['điểm là chữ', four({ score: '3' })],
    ['thiếu lý do', four({ reason: '  ' })],
    ['thiếu một tiêu chí', four().slice(1)],
    ['không phải mảng', { STRUCTURE: 3 }],
  ])('%s → null (AiService thử lại rồi 502)', (_t, raw) => {
    expect(normalizeCriteria(raw)).toBeNull();
  });
});

describe('machineScore: "Dễ đọc bằng máy" tính bằng quy tắc', () => {
  const details = detailsFromFlat({ ...EMPTY_EXTRACTED, experience: ['Thực tập ABC'], skills: ['Go'], education: ['ĐH A'] });
  const contact = { email: 'a@vidu.test', phone: '0900 000 001', location: '', link: '' };
  const text = 'Kinh nghiệm: thực tập ABC 06/2024 – 12/2024';

  it('đủ mục, có liên hệ, có mốc thời gian, chữ đọc được → 4', () => {
    expect(machineScore(text, details, contact)).toEqual({ key: 'MACHINE', score: 4, reason: expect.stringMatching(/đủ/i) });
  });

  it('thiếu gì thì trừ và nói rõ thiếu gì; không bao giờ dưới 1', () => {
    const noSkill = { ...details, skills: [] };
    const r = machineScore('Kinh nghiệm: thực tập ABC', noSkill, contact);
    expect(r.score).toBe(2);
    expect(r.reason).toMatch(/kỹ năng/i);
    expect(r.reason).toMatch(/mốc thời gian/i);
    const worst = machineScore('\uFFFD\uFFFD\uFFFD abc', detailsFromFlat(EMPTY_EXTRACTED), { email: '', phone: '', location: '', link: '' });
    expect(worst.score).toBe(1);
  });

  it('CV tải trước khi có thẻ liên hệ: thấy "[đã ẩn]" trong chữ thì coi là có liên hệ', () => {
    expect(machineScore(`${text}\nEmail: [đã ẩn]`, details, { email: '', phone: '', location: '', link: '' }).score).toBe(4);
  });
});

it('overallScore: trung bình, làm tròn một chữ số', () => {
  expect(overallScore([{ score: 3 }, { score: 3 }, { score: 2 }, { score: 4 }, { score: 4 }])).toBe(3.2);
});

describe('mentions: tìm từ khóa trong chữ', () => {
  it.each([
    ['dùng PostgreSQL và docker', 'Docker', true],
    ['Kiểm thử phần mềm', 'kiem thu', true],
    ['KIỂM THỬ', 'Kiểm thử'.normalize('NFD'), true],
    ['viết bằng NodeJS', 'Node.js', true],
    ['viết bằng Node.js', 'NodeJS', true],
    ['unit-test', 'Unit Test', true],
    ['dùng C++ và C#', 'C#', true],
    ['dùng C++', 'C', false],
    ['JavaScript', 'Java', false],
    ['MongoDB', 'Go', false],
    ['bàn gỗ', 'Go', false],
    ['Go, Kafka', 'go', true],
    ['', 'Go', false],
    ['abc', '  ', false],
  ])('"%s" có "%s" → %s', (text, term, expected) => {
    expect(mentions(text, term)).toBe(expected);
  });
});

describe('normalizeRequirements và matchJob', () => {
  const JD = 'Cần Go, PostgreSQL, Docker, Redis. Ưu tiên: gRPC, unit test.';
  const req = (name: string, kind: Requirement['kind'] = 'REQUIRED', aliases: string[] = []): Requirement => ({ name, kind, aliases });

  it('bỏ yêu cầu AI bịa (không có trong JD), sai kiểu, trùng', () => {
    const r = normalizeRequirements(
      [req('Go'), req('go'), req('Kubernetes'), { name: 5 }, null, { ...req('Docker'), kind: 'LA' }, req('gRPC', 'KEYWORD')],
      JD,
    );
    expect(r).toEqual([req('Go'), req('gRPC', 'KEYWORD')]);
  });

  it('không phải mảng → null để thử lại', () => {
    expect(normalizeRequirements(undefined, JD)).toBeNull();
  });

  it('yêu cầu có trong CV không bị báo thiếu, kể cả khác hoa/thường, dấu, cách viết', () => {
    const cv = 'golang, POSTGRES, Kiem thu don vi';
    const m = matchJob(
      [req('Go', 'REQUIRED', ['Golang']), req('PostgreSQL', 'REQUIRED', ['Postgres']), req('Docker'), req('Kiểm thử đơn vị', 'KEYWORD'), req('gRPC', 'KEYWORD')],
      cv,
    );
    expect(m).toEqual({ matched: ['Go', 'PostgreSQL'], missing: ['Docker'], keywords: ['gRPC'] });
  });
});
