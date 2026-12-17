// Sinh lại CV giả cho test tách CV (specs/tai-cv, mục "Sửa lỗi tách CV 2 cột"). Dữ liệu bịa, không phải CV thật.
// Chạy từ thư mục gốc repo (cần Chromium của Playwright ở frontend và textutil của macOS):
//   node backend/test/fixtures/sinh-cv-mau.mjs
// Ra: cv-2-cot.pdf (cột phụ trái hẹp, cột chính phải rộng, như CV mẫu bị lỗi), cv-1-cot.pdf, cv-1-cot.docx.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '../../../frontend/node_modules/@playwright/test/index.mjs';

const DIR = import.meta.dirname;

const css = `
  body { font-family: Arial, sans-serif; font-size: 11pt; margin: 0; }
  h1 { font-size: 20pt; margin: 0 0 4pt; } h2 { font-size: 12pt; margin: 14pt 0 4pt; }
  p, li { margin: 0 0 3pt; line-height: 1.3; } ul { padding-left: 14pt; margin: 0; }
  .role { font-size: 13pt; margin-bottom: 8pt; }
`;

const HAI_COT = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${css}
  .wrap { display: flex; gap: 28pt; padding: 36pt; }
  .side { width: 150pt; flex: none; } .main { flex: 1; }
</style></head><body><div class="wrap">
  <div class="side">
    <p>01/01/2004</p>
    <p>huyen.mau@vidu.test</p>
    <p>0901 234 567</p>
    <p>Hà Nội</p>
    <h2>Học vấn</h2>
    <p>Đại học Mẫu Hà Nội, ngành Công nghệ thông tin, khóa 2022–2026</p>
    <h2>Ngoại ngữ</h2>
    <p>Tiếng Anh: đọc hiểu tài liệu kỹ thuật, giao tiếp cơ bản</p>
    <h2>Điểm mạnh</h2>
    <p>Cẩn thận, kiên nhẫn khi tìm lỗi</p>
    <p>Có nền tảng lập trình, dễ trao đổi với đội phát triển</p>
  </div>
  <div class="main">
    <h1>Trần Thị Khánh Huyền</h1>
    <p class="role">Fresher Tester / Business Analyst</p>
    <h2>Mục tiêu nghề nghiệp</h2>
    <p>Sinh viên năm cuối ngành Công nghệ thông tin, đã làm đồ án web GymFlow theo Scrum. Tuy chưa có kinh nghiệm đi làm,
      mình chăm chỉ, cẩn thận và ham học hỏi. Trong một năm tới, mình mong muốn nắm vững quy trình kiểm thử và phân tích
      yêu cầu, lấy chứng chỉ kiểm thử cơ bản.</p>
    <h2>Dự án</h2>
    <p>GymFlow: hệ thống quản lý phòng tập (đồ án môn học, nhóm 6 người)</p>
    <ul>
      <li>Viết tài liệu yêu cầu với 60 yêu cầu chức năng và ma trận phân quyền cho 3 vai trò người dùng.</li>
      <li>Làm việc theo Scrum, review code và chạy kiểm thử tự động trước khi gộp nhánh.</li>
    </ul>
    <h2>Kỹ năng</h2>
    <p>Viết test case, báo lỗi rõ ràng</p>
    <p>SQL, Java, Postman</p>
  </div>
</div></body></html>`;

const MOT_COT_BODY = `
  <h1>Lê Văn Mẫu</h1>
  <p class="role">Backend Developer</p>
  <p>mau.le@vidu.test · 0987 654 321</p>
  <h2>Giới thiệu</h2>
  <p>Lập trình viên backend một năm kinh nghiệm với Node.js, thích tối ưu truy vấn cơ sở dữ liệu.</p>
  <h2>Kinh nghiệm</h2>
  <p>Thực tập sinh Backend tại Công ty Mẫu (6 tháng): viết API thanh toán bằng NestJS.</p>
  <h2>Dự án</h2>
  <p>Hệ thống đặt vé dùng NestJS và PostgreSQL, phục vụ 2.000 đơn mỗi ngày.</p>
  <h2>Học vấn</h2>
  <p>Đại học Mẫu Hà Nội, ngành Kỹ thuật phần mềm.</p>
  <h2>Kỹ năng</h2>
  <p>TypeScript, Docker, Git</p>`;
const MOT_COT = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${css}
  body { padding: 36pt; }</style></head><body>${MOT_COT_BODY}</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, html] of [['cv-2-cot.pdf', HAI_COT], ['cv-1-cot.pdf', MOT_COT]]) {
  await page.setContent(html);
  writeFileSync(path.join(DIR, name), await page.pdf({ format: 'A4', printBackground: false }));
}
await browser.close();

// DOCX: textutil đổi HTML sang DOCX (mỗi đoạn một paragraph), như CV DOCX 1 cột bình thường.
const tmp = mkdtempSync(path.join(tmpdir(), 'cv-mau-'));
const htmlFile = path.join(tmp, 'cv-1-cot.html');
writeFileSync(htmlFile, `<!doctype html><html lang="vi"><head><meta charset="utf-8"></head><body>${MOT_COT_BODY}</body></html>`);
execFileSync('textutil', ['-convert', 'docx', '-output', path.join(DIR, 'cv-1-cot.docx'), htmlFile]);
console.log('Đã sinh cv-2-cot.pdf, cv-1-cot.pdf, cv-1-cot.docx');
