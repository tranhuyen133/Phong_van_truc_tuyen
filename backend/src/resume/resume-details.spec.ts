import { findContact, parseContact } from './resume-contact.js';
import { DETAILS_SCHEMA, detailsFromFlat, detailsOf, flattenDetails, normalizeDetails, parseDetails } from './resume-details.js';
import { parseExtracted, resumeSnapshot } from './resume-text.js';

const job = { company: 'FinTech Việt', role: 'Backend Developer', period: '03/2024 – Hiện tại', bullets: ['Viết API thanh toán', 'Giảm 42% độ trễ'], check: null };
const full = {
  fullName: 'Trần Thị Mẫu',
  targetRole: 'Backend Developer',
  summary: 'Hai năm kinh nghiệm.',
  experience: [job],
  projects: [{ name: 'URL Shortener', tech: 'Go, Gin', result: 'Rút gọn liên kết', check: null }],
  education: [{ school: 'ĐH Bách khoa', major: 'Kỹ thuật phần mềm', period: '2018–2022', gpa: '3.4/4', check: null }],
  certificates: [{ name: 'TOEIC 820', year: '2023', check: null }],
  skills: ['Go', 'Redis'],
  languages: ['Tiếng Anh'],
};

describe('CV có cấu trúc (specs/cv-day-du, GĐ 1)', () => {
  it('ghép thành các dòng như khuôn cũ để buổi luyện, góp ý, thư dùng tiếp', () => {
    const flat = flattenDetails(full);
    expect(flat.experience).toEqual(['Backend Developer tại FinTech Việt (03/2024 – Hiện tại): Viết API thanh toán; Giảm 42% độ trễ']);
    expect(flat.projects).toEqual(['URL Shortener (Go, Gin): Rút gọn liên kết']);
    expect(flat.education).toEqual(['ĐH Bách khoa, ngành Kỹ thuật phần mềm, 2018–2022, GPA 3.4/4', 'TOEIC 820 (2023)']);
    expect(parseExtracted(flat)).toEqual(flat);
    expect(resumeSnapshot(flat)).toContain('- URL Shortener (Go, Gin): Rút gọn liên kết');
  });

  it('CV khuôn cũ: mỗi dòng thành một mục, ghép lại ra đúng các dòng cũ (không mất dòng nào)', () => {
    const old = parseExtracted({
      summary: 's',
      experience: ['Thực tập Node.js 6 tháng', 'x'.repeat(400)],
      projects: ['API đặt hàng', 'y'.repeat(400)],
      skills: ['TypeScript'],
      education: ['ĐH Bách khoa', 'z'.repeat(400)],
    })!;
    const d = detailsFromFlat(old);
    expect(d.experience[0]).toEqual({ company: '', role: '', period: '', bullets: ['Thực tập Node.js 6 tháng'], check: null });
    expect(flattenDetails(d)).toEqual(old);
    expect(parseDetails(d)).toEqual(d);
  });

  it('đọc từ DB: có details thì dùng, không có hoặc hỏng thì dựng từ dòng cũ', () => {
    const flat = flattenDetails(full);
    expect(detailsOf({ ...flat, details: full })).toEqual(full);
    expect(detailsOf({ ...flat, details: { hong: 1 } }).experience[0].bullets).toEqual(flat.experience);
    expect(detailsOf(null).experience).toEqual([]);
  });

  it('người dùng lưu: cắt khoảng trắng, bỏ mục trống; sai khuôn hoặc quá dài → null', () => {
    const blank = { company: ' ', role: '', period: '', bullets: [' '], check: null };
    expect(parseDetails({ ...full, fullName: ' An ', experience: [blank, job] })).toEqual({ ...full, fullName: 'An' });
    expect(parseDetails({ ...full, summary: 'a'.repeat(601) })).toBeNull();
    expect(parseDetails({ ...full, experience: 'x' })).toBeNull();
    expect(parseDetails({ ...full, experience: [{ ...job, bullets: ['a'.repeat(401)] }] })).toBeNull();
    expect(parseDetails({ ...full, skills: Array.from({ length: 21 }, (_, i) => `k${i}`) })).toBeNull();
    expect(parseDetails({ ...full, education: Array.from({ length: 21 }, () => full.education[0]) })).toBeNull();
    expect(parseDetails([])).toBeNull();
  });

  it('kết quả AI: giữ dấu "cần kiểm tra lại", chỉ giữ câu trích có thật trong CV', () => {
    const text = 'TechCorp VN  –  Junior\n07/22? – 02/24';
    const ai = {
      ...full,
      experience: [
        { ...job, check: { reason: 'Mốc thời gian không rõ', quote: '07/22? – 02/24' } },
        { ...job, check: { reason: 'Không chắc', quote: 'câu AI tự viết' } },
        { ...job, check: { reason: '', quote: '' } },
      ],
    };
    expect(normalizeDetails(ai, text)!.experience.map((e) => e.check)).toEqual([
      { reason: 'Mốc thời gian không rõ', quote: '07/22? – 02/24' },
      { reason: 'Không chắc', quote: '' },
      null,
    ]);
  });

  it('kết quả AI: lố thì cắt, mục là chuỗi vẫn nhận, thiếu khóa chính → null để thử lại', () => {
    const out = normalizeDetails({ ...full, skills: Array.from({ length: 25 }, (_, i) => `k${i}`), projects: ['API đặt hàng', 3] }, '')!;
    expect(out.skills).toHaveLength(20);
    expect(flattenDetails(out).projects).toEqual(['API đặt hàng']);
    expect(normalizeDetails({ ...full, education: undefined }, '')).toBeNull();
    expect(normalizeDetails({ ...full, summary: 1 }, '')).toBeNull();
  });

  it('khuôn gửi AI không có ô liên hệ', () => {
    expect(JSON.stringify(DETAILS_SCHEMA)).not.toMatch(/email|phone|location/);
  });
});

describe('Liên hệ trong CV', () => {
  it('tìm email, điện thoại, link GitHub/LinkedIn; không thấy thì rỗng', () => {
    expect(findContact('Lan\n0912 348 720 · lan@vidu.test\ngithub.com/lan-dev, Hà Nội')).toEqual({
      email: 'lan@vidu.test',
      phone: '0912 348 720',
      location: '',
      link: 'github.com/lan-dev',
    });
    expect(findContact('Không có gì')).toEqual({ email: '', phone: '', location: '', link: '' });
  });

  it('người dùng lưu: thiếu ô thì rỗng, sai kiểu hoặc quá dài → null', () => {
    expect(parseContact({ email: ' a@b.vn ' })).toEqual({ email: 'a@b.vn', phone: '', location: '', link: '' });
    expect(parseContact({ phone: 912 })).toBeNull();
    expect(parseContact({ location: 'a'.repeat(201) })).toBeNull();
    expect(parseContact('x')).toBeNull();
  });
});
