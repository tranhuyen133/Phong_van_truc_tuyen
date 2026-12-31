import { describe, expect, it } from 'vitest';
import { readResumeText } from './resume-reader.js';
import { normalizeExtracted } from './resume-text.js';
import { buildExtractResumePrompt } from '../ai/prompts.js';

/**
 * Tạo PDF 1 trang hợp lệ với các đoạn chữ đặt tại tọa độ (x, y) cho trước.
 * Dùng để giả lập bố cục 2 cột (cột trái x=50, cột phải x=320) hoặc 1 cột.
 */
function buildTestPdf(items: { text: string; x: number; y: number }[]): Buffer {
  const streamLines = items.map(
    ({ text, x, y }) =>
      `BT /F1 11 Tf 1 0 0 1 ${x} ${y} Tm (${text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')}) Tj ET`,
  );
  const stream = streamLines.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(stream, 'latin1')} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

describe('CV 2 cột & tách trường (F09)', () => {
  it('đọc PDF 2 cột theo từng cột/khối thay vì trộn lẫn hai cột theo dòng ngang', async () => {
    // Trong stream PDF, cố tình đặt xen kẽ tọa độ y giống nhau giữa cột trái (x=50) và cột phải (x=320)
    const pdf = buildTestPdf([
      { text: 'NGAY SINH: 13/03/2005', x: 50, y: 760 },
      { text: 'TRAN THI KHANH HUYEN', x: 320, y: 760 },
      { text: 'LIEN HE: 0901234567', x: 50, y: 740 },
      { text: 'Fresher Tester / Business Analyst', x: 320, y: 740 },
      { text: 'HOC VAN: Dai hoc Bach Khoa', x: 50, y: 700 },
      { text: 'MUC TIEU NGHE NGHIEP', x: 320, y: 700 },
      { text: 'KY NANG: SQL, Postman', x: 50, y: 680 },
      { text: 'Chua co kinh nghiem di lam, cham chi.', x: 320, y: 680 },
      { text: 'DU AN: GymFlow (Scrum)', x: 320, y: 640 },
    ]);

    const text = await readResumeText('pdf', pdf);
    // Không xen kẽ từng dòng giữa hai cột. Cột chính (bên phải, nhiều chữ hơn) đọc trước; dòng đầu cột phụ (ngày sinh,
    // liên hệ, trước tiêu đề mục đầu tiên) đặt sau họ tên/vị trí; phần còn lại của cột phụ (học vấn) đọc sau cột chính.
    const idxDob = text.indexOf('NGAY SINH: 13/03/2005');
    const idxEdu = text.indexOf('HOC VAN: Dai hoc Bach Khoa');
    const idxName = text.indexOf('TRAN THI KHANH HUYEN');
    const idxProject = text.indexOf('DU AN: GymFlow (Scrum)');

    expect(idxName).toBe(0);
    expect(idxDob).toBeGreaterThan(idxName);
    expect(idxProject).toBeGreaterThan(idxDob);
    expect(idxEdu).toBeGreaterThan(idxProject);
  });

  it('đọc PDF 1 cột bình thường', async () => {
    const pdf = buildTestPdf([
      { text: 'NGUYEN VAN A', x: 50, y: 760 },
      { text: 'Backend Developer', x: 50, y: 740 },
      { text: 'KINH NGHIEM: Cong ty ABC', x: 50, y: 700 },
    ]);
    const text = await readResumeText('pdf', pdf);
    expect(text).toContain('NGUYEN VAN A');
    expect(text).toContain('Backend Developer');
    expect(text).toContain('KINH NGHIEM: Cong ty ABC');
  });

  it('normalizeExtracted không cắt giữa từ khi vượt quá giới hạn độ dài', () => {
    const longItem = 'kinh nghiệm đi làm, mình chăm chỉ, cẩn thận và ham học hỏi. ' + 'a '.repeat(220) + 'Trang';
    const out = normalizeExtracted({
      summary: 'Mục tiêu nghề nghiệp rõ ràng. ' + 'b '.repeat(310) + 'Cuối',
      experience: [longItem],
      projects: [],
      skills: [],
      education: [],
    });
    expect(out).not.toBeNull();
    // Không được kết thúc bằng một từ bị cắt dở
    expect(out!.summary.endsWith(' ')).toBe(false);
    expect(out!.experience[0].endsWith('Tr')).toBe(false);
    expect(out!.experience[0].length).toBeLessThanOrEqual(400);
    expect(out!.summary.length).toBeLessThanOrEqual(600);
  });

  it('prompt tách CV yêu cầu không đưa ngày sinh vào summary và để experience rỗng nếu chưa có kinh nghiệm', () => {
    const { system, user } = buildExtractResumePrompt('Test CV');
    expect(user).toContain('<cv>');
    expect(system).toMatch(/ngày sinh|thông tin cá nhân/i);
    expect(system).toMatch(/chưa có kinh nghiệm|mảng rỗng/i);
  });
});
