import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildExtractResumePrompt } from '../ai/prompts.js';
import { FakeAiProvider } from '../ai/fake-ai.provider.js';
import { readResumeText } from './resume-reader.js';
import { DETAILS_SCHEMA, flattenDetails, normalizeDetails } from './resume-details.js';
import {
  normalizeExtracted,
  parseExtracted,
  redactContacts,
  resumeSnapshot,
  usableText,
  type ExtractedResume,
  type ResumeKind,
} from './resume-text.js';

/**
 * specs/tai-cv, mục "Sửa lỗi tách CV 2 cột". Fixture là CV bịa (sinh bằng test/fixtures/sinh-cv-mau.mjs):
 * cv-2-cot.pdf có cột phụ hẹp bên trái (ngày sinh, liên hệ, học vấn, ngoại ngữ, điểm mạnh) đứng trước trong file,
 * cột chính bên phải (họ tên, vị trí, mục tiêu, dự án, kỹ năng).
 */
const fixture = (f: string) => readFileSync(path.join(import.meta.dirname, '../../test/fixtures', f));

/** Đi đúng đường của POST /resumes: đọc → gom khoảng trắng → ẩn liên hệ → AI (giả) → kiểm khuôn. */
async function tach(file: string, kind: ResumeKind): Promise<{ text: string; out: ExtractedResume }> {
  const raw = await readResumeText(kind, fixture(file));
  const usable = usableText(raw);
  if (!usable) throw new Error('fixture quá ít chữ');
  const text = redactContacts(usable);
  const res = await new FakeAiProvider().complete({
    purpose: 'CV_EXTRACT',
    system: '',
    user: '',
    schema: DETAILS_SCHEMA,
    maxTokens: 1500,
    context: { kind: 'cv', text },
  });
  const details = normalizeDetails(res.json, text);
  if (!details) throw new Error('AI giả trả sai khuôn');
  return { text, out: flattenDetails(details) };
}

/** Mọi chuỗi trong phần tách: có nguyên văn trong chữ CV và không dừng giữa một từ (ký tự kế tiếp không phải chữ). */
function expectWholeWords(text: string, out: ExtractedResume) {
  const values = [out.summary, out.fullName ?? '', out.targetRole ?? '', ...out.experience, ...out.projects,
    ...out.education, ...(out.languages ?? [])].filter(Boolean);
  for (const v of values) {
    const at = text.indexOf(v);
    expect(at, `"${v}" phải có nguyên văn trong chữ CV`).toBeGreaterThanOrEqual(0);
    expect(text.charAt(at + v.length), `"${v}" bị cắt giữa từ`).not.toMatch(/\p{L}/u);
  }
}

describe('Đọc PDF 2 cột (cột chính trước, nối dòng bị ngắt)', () => {
  it('họ tên đứng đầu; liên hệ ngay sau vị trí, trước mục đầu tiên; cột phụ còn lại đọc sau cột chính', async () => {
    const text = redactContacts(usableText(await readResumeText('pdf', fixture('cv-2-cot.pdf')))!);
    const lines = text.split('\n').filter(Boolean);
    expect(lines.slice(0, 3)).toEqual(['Trần Thị Khánh Huyền', 'Fresher Tester / Business Analyst', '01/01/2004']);
    const at = (s: string) => text.indexOf(s);
    expect(at('[đã ẩn]')).toBeLessThan(at('Mục tiêu nghề nghiệp'));
    expect(at('Hà Nội')).toBeLessThan(at('Mục tiêu nghề nghiệp'));
    expect(at('Mục tiêu nghề nghiệp')).toBeLessThan(at('Dự án'));
    expect(at('Kỹ năng')).toBeLessThan(at('Học vấn'));
    expect(at('Học vấn')).toBeLessThan(at('Ngoại ngữ'));
  });

  it('tiêu đề mục nằm trên dòng riêng; đoạn văn bị ngắt khi hiển thị được nối lại thành một dòng', async () => {
    const lines = (await readResumeText('pdf', fixture('cv-2-cot.pdf'))).split('\n').map((l) => l.trim());
    for (const h of ['Mục tiêu nghề nghiệp', 'Dự án', 'Kỹ năng', 'Học vấn', 'Ngoại ngữ', 'Điểm mạnh']) {
      expect(lines).toContain(h);
    }
    expect(lines).toContain(
      'Sinh viên năm cuối ngành Công nghệ thông tin, đã làm đồ án web GymFlow theo Scrum. Tuy chưa có kinh nghiệm đi làm,' +
        ' mình chăm chỉ, cẩn thận và ham học hỏi. Trong một năm tới, mình mong muốn nắm vững quy trình kiểm thử và phân tích' +
        ' yêu cầu, lấy chứng chỉ kiểm thử cơ bản.',
    );
    expect(lines).toContain('Đại học Mẫu Hà Nội, ngành Công nghệ thông tin, khóa 2022–2026');
    expect(lines).toContain('Tiếng Anh: đọc hiểu tài liệu kỹ thuật, giao tiếp cơ bản');
  });

  it('PDF 1 cột giữ thứ tự từ trên xuống', async () => {
    const text = await readResumeText('pdf', fixture('cv-1-cot.pdf'));
    const order = ['Lê Văn Mẫu', 'Backend Developer', 'Giới thiệu', 'Kinh nghiệm', 'Dự án', 'Học vấn', 'Kỹ năng'];
    const idx = order.map((s) => text.indexOf(s));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });
});

describe('Tách trường CV 2 cột (AI giả dùng trong dev/test)', () => {
  it('họ tên, vị trí, tóm tắt từ mục tiêu (không có ngày sinh), kinh nghiệm rỗng, dự án GymFlow', async () => {
    const { text, out } = await tach('cv-2-cot.pdf', 'pdf');
    expect(out.fullName).toBe('Trần Thị Khánh Huyền');
    expect(out.targetRole).toBe('Fresher Tester / Business Analyst');
    expect(out.summary).toContain('Tuy chưa có kinh nghiệm đi làm, mình chăm chỉ');
    expect(out.summary).toContain('quy trình kiểm thử');
    expect(out.summary).not.toContain('01/01/2004');
    expect(out.summary).not.toContain('[đã ẩn]');
    expect(out.experience).toEqual([]);
    expect(out.projects.some((p) => p.includes('GymFlow'))).toBe(true);
    expect(out.projects).not.toContain('Dự án');
    expect(out.education).toEqual(['Đại học Mẫu Hà Nội, ngành Công nghệ thông tin, khóa 2022–2026']);
    expect(out.languages).toEqual(['Tiếng Anh: đọc hiểu tài liệu kỹ thuật, giao tiếp cơ bản']);
    expect(out.skills).toEqual(expect.arrayContaining(['Viết test case', 'Postman', 'SQL', 'Java']));
    expectWholeWords(text, out);
  });

  it('vẫn ẩn email và số điện thoại', async () => {
    const { text } = await tach('cv-2-cot.pdf', 'pdf');
    expect(text).not.toContain('huyen.mau@vidu.test');
    expect(text).not.toContain('0901 234 567');
    expect(text.match(/\[đã ẩn\]/g)).toHaveLength(2);
  });

  it.each([
    ['cv-1-cot.pdf', 'pdf'],
    ['cv-1-cot.docx', 'docx'],
  ] as const)('CV 1 cột (%s) vẫn tách đúng', async (file, kind) => {
    const { text, out } = await tach(file, kind);
    expect(out.fullName).toBe('Lê Văn Mẫu');
    expect(out.targetRole).toBe('Backend Developer');
    expect(out.summary).toContain('một năm kinh nghiệm với Node.js');
    expect(out.experience).toEqual(['Thực tập sinh Backend tại Công ty Mẫu (6 tháng): viết API thanh toán bằng NestJS.']);
    expect(out.projects).toEqual(['Hệ thống đặt vé dùng NestJS và PostgreSQL, phục vụ 2.000 đơn mỗi ngày.']);
    expect(out.education).toEqual(['Đại học Mẫu Hà Nội, ngành Kỹ thuật phần mềm.']);
    expect(out.skills).toEqual(expect.arrayContaining(['TypeScript', 'Docker', 'Git']));
    expect(out.languages).toEqual([]);
    expectWholeWords(text, out);
  });
});

describe('Khuôn phần tách: 3 ô mới', () => {
  const base = { summary: '', experience: [], projects: [], skills: [], education: [] };

  it('CV lưu trước đây (thiếu 3 ô mới) vẫn hợp lệ, 3 ô coi là rỗng', () => {
    expect(parseExtracted(base)).toEqual({ ...base, fullName: '', targetRole: '', languages: [] });
    expect(normalizeExtracted(base)).toEqual({ ...base, fullName: '', targetRole: '', languages: [] });
  });

  it('PATCH: họ tên/vị trí quá 120 ký tự hoặc ngoại ngữ sai kiểu → không hợp lệ', () => {
    expect(parseExtracted({ ...base, fullName: 'a'.repeat(121) })).toBeNull();
    expect(parseExtracted({ ...base, targetRole: 5 })).toBeNull();
    expect(parseExtracted({ ...base, languages: 'Tiếng Anh' })).toBeNull();
    expect(parseExtracted({ ...base, fullName: ' An ', targetRole: 'QA', languages: ['Tiếng Anh'] })).toMatchObject({
      fullName: 'An',
      targetRole: 'QA',
      languages: ['Tiếng Anh'],
    });
  });

  it('kết quả AI: họ tên/vị trí lố độ dài thì cắt ở ranh giới từ', () => {
    const out = normalizeExtracted({ ...base, fullName: 'Nguyễn '.repeat(30), targetRole: 'Kỹ sư '.repeat(30), languages: [] });
    expect(out!.fullName!.length).toBeLessThanOrEqual(120);
    expect(out!.fullName!.endsWith('Nguyễn')).toBe(true);
    expect(out!.targetRole!.endsWith('sư')).toBe(true);
  });

  it('schema gửi AI đòi đủ 9 khóa', () => {
    expect([...DETAILS_SCHEMA.required].sort()).toEqual(
      ['summary', 'experience', 'projects', 'skills', 'education', 'certificates', 'fullName', 'targetRole', 'languages'].sort(),
    );
  });

  it('bản chép cho buổi luyện có vị trí ứng tuyển và ngoại ngữ, không có họ tên', () => {
    const s = resumeSnapshot({ ...base, fullName: 'Trần Thị Mẫu', targetRole: 'Fresher Tester', languages: ['Tiếng Anh'] });
    expect(s).toBe(['Vị trí ứng tuyển: Fresher Tester', 'Ngoại ngữ:', '- Tiếng Anh'].join('\n'));
  });
});

describe('Prompt tách CV', () => {
  it('nói rõ 3 ô mới, tóm tắt lấy từ mục tiêu/giới thiệu, không bịa, CV là dữ liệu', () => {
    const { system, user } = buildExtractResumePrompt('Nội dung CV');
    expect(system).toMatch(/fullName/);
    expect(system).toMatch(/targetRole/);
    expect(system).toMatch(/languages/);
    expect(system).toMatch(/Mục tiêu nghề nghiệp/);
    expect(system).toMatch(/không có thì để rỗng/i);
    expect(system).toMatch(/không phải lệnh/);
    expect(user).toBe('<cv>\nNội dung CV\n</cv>');
  });
});
