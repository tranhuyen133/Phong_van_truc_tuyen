import { MAX_TEXT, MIN_TEXT, parseExtracted, redactContacts, sniffKind, usableText } from './resume-text.js';

describe('redactContacts (FR-38: ẩn email và số điện thoại trước khi gửi AI)', () => {
  it.each([
    ['Liên hệ: 0912 348 720.', 'Liên hệ: [đã ẩn].'],
    ['ĐT +84 912348720', 'ĐT [đã ẩn]'],
    ['Văn phòng (028) 3822 1234', 'Văn phòng [đã ẩn]'],
    ['SĐT: 0912.348.720', 'SĐT: [đã ẩn]'],
    ['Mail a.b+c@x.vn hoặc lan_tran@gmail.com', 'Mail [đã ẩn] hoặc [đã ẩn]'],
  ])('ẩn %s', (input, out) => {
    expect(redactContacts(input)).toBe(out);
  });

  it.each([
    '2 năm kinh nghiệm Node.js, 2021 – 2023',
    'Giảm thời gian phản hồi từ 1200 ms xuống 300 ms',
    'Doanh thu 100 triệu, 15.000 người dùng',
    'GPA 3.45/4, IELTS 7.0',
  ])('không ẩn số khác: %s', (input) => {
    expect(redactContacts(input)).toBe(input);
  });
});

describe('sniffKind (kiểm byte đầu, không tin đuôi file)', () => {
  it('PDF bắt đầu bằng %PDF', () => {
    expect(sniffKind(Buffer.from('%PDF-1.7 ...'))).toBe('pdf');
  });
  it('DOCX là zip (PK\\x03\\x04)', () => {
    expect(sniffKind(Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2]))).toBe('docx');
  });
  it('ảnh hoặc chữ thường → null', () => {
    expect(sniffKind(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBeNull();
    expect(sniffKind(Buffer.from('xin chào'))).toBeNull();
  });
});

describe('usableText', () => {
  it(`ít hơn ${MIN_TEXT} ký tự (bỏ khoảng trắng) → null`, () => {
    expect(usableText(`  ${'a '.repeat(MIN_TEXT - 1)}`)).toBeNull();
  });
  it('gom khoảng trắng thừa và cắt ở MAX_TEXT', () => {
    const t = usableText(`Dòng 1\n\n\n\nDòng   2 ${'x'.repeat(MAX_TEXT)}`);
    expect(t?.startsWith('Dòng 1\n\nDòng 2 ')).toBe(true);
    expect(t?.length).toBe(MAX_TEXT);
  });
});

describe('parseExtracted', () => {
  const ok = {
    summary: 'Backend fresher.',
    experience: ['Thực tập Node.js 6 tháng'],
    projects: ['API đặt hàng'],
    skills: ['TypeScript', 'PostgreSQL'],
    education: ['ĐH Bách khoa'],
  };
  it('đúng khuôn → trả về (bỏ khóa thừa, cắt khoảng trắng)', () => {
    // 3 ô thêm sau (fullName, targetRole, languages) thiếu thì điền rỗng.
    expect(parseExtracted({ ...ok, skills: [' TypeScript '], extra: 1 })).toEqual({
      ...ok,
      skills: ['TypeScript'],
      fullName: '',
      targetRole: '',
      languages: [],
    });
  });
  it.each([
    ['thiếu khóa', { ...ok, education: undefined }],
    ['summary quá 600', { ...ok, summary: 'a'.repeat(601) }],
    ['quá 20 phần tử', { ...ok, skills: Array.from({ length: 21 }, (_, i) => `k${i}`) }],
    ['phần tử rỗng', { ...ok, projects: ['  '] }],
    ['phần tử quá 400', { ...ok, projects: ['a'.repeat(401)] }],
    ['phần tử không phải chuỗi', { ...ok, skills: [1] }],
    ['không phải object', 'abc'],
  ])('%s → null', (_, v) => {
    expect(parseExtracted(v)).toBeNull();
  });
});

describe('normalizeExtracted (kết quả AI: cắt cho vừa khuôn, không bỏ cả CV)', () => {
  it('cắt còn 20 phần tử, mỗi phần tử 400 ký tự, summary 600; bỏ phần tử rỗng/không phải chuỗi', async () => {
    const { normalizeExtracted } = await import('./resume-text.js');
    const out = normalizeExtracted({
      summary: 's'.repeat(700),
      experience: ['a'.repeat(450), '  ', 3, 'Thực tập'],
      projects: [],
      skills: Array.from({ length: 25 }, (_, i) => `k${i}`),
      education: ['ĐH'],
    });
    expect(out?.summary).toHaveLength(600);
    expect(out?.experience).toEqual(['a'.repeat(400), 'Thực tập']);
    expect(out?.skills).toHaveLength(20);
  });
  it('thiếu khóa hoặc sai kiểu gốc → null (để thử lại)', async () => {
    const { normalizeExtracted } = await import('./resume-text.js');
    expect(normalizeExtracted({ summary: 'x', experience: [], projects: [], skills: [] })).toBeNull();
    expect(normalizeExtracted({ summary: 1, experience: [], projects: [], skills: [], education: [] })).toBeNull();
    expect(normalizeExtracted(null)).toBeNull();
  });
});
