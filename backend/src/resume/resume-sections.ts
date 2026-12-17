/**
 * Tiêu đề mục CV (specs/tai-cv, "Sửa lỗi tách CV 2 cột"). Dùng chung cho bước trích chữ PDF (giữ tiêu đề trên dòng riêng,
 * đặt liên hệ của cột phụ lên đầu) và AI giả (tách theo mục). Nhận có dấu/không dấu, hoa/thường, có dấu ":" ở cuối.
 */
export type SectionKey = 'summary' | 'experience' | 'projects' | 'skills' | 'education' | 'languages';

const HEADINGS: Record<SectionKey, string[]> = {
  summary: ['mục tiêu nghề nghiệp', 'mục tiêu', 'giới thiệu', 'giới thiệu bản thân', 'tóm tắt', 'objective',
    'career objective', 'summary', 'about me', 'profile'],
  experience: ['kinh nghiệm', 'kinh nghiệm làm việc', 'experience', 'work experience'],
  projects: ['dự án', 'dự án đã làm', 'project', 'projects'],
  skills: ['kỹ năng', 'kiến thức nền tảng', 'điểm mạnh', 'skills', 'strengths'],
  education: ['học vấn', 'chứng chỉ', 'education', 'certificates', 'certifications'],
  languages: ['ngoại ngữ', 'languages', 'language'],
};

/** Bỏ dấu tiếng Việt, chữ thường, gom khoảng trắng (đ → d). */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const LOOKUP = new Map<string, SectionKey>();
for (const [key, names] of Object.entries(HEADINGS) as [SectionKey, string[]][]) {
  for (const n of names) LOOKUP.set(fold(n), key);
}

/** Cả dòng là một tiêu đề mục ("Học vấn", "HOC VAN:") → khóa mục; không thì null. */
export function headingOf(line: string): SectionKey | null {
  return LOOKUP.get(fold(line).replace(/\s*:$/, '')) ?? null;
}

/** Tiêu đề kèm nội dung trên cùng dòng ("Học vấn: Đại học …") → khóa mục và phần nội dung; không thì null. */
export function inlineHeading(line: string): { key: SectionKey; rest: string } | null {
  const i = line.indexOf(':');
  if (i <= 0) return null;
  const key = headingOf(line.slice(0, i));
  const rest = line.slice(i + 1).trim();
  return key && rest ? { key, rest } : null;
}
