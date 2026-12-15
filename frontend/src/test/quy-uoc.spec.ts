// @vitest-environment node
/**
 * Test quét mã nguồn: giữ đúng quy ước giao diện trong CLAUDE.md và specs/giao-dien-tai-khoan.
 * - Chỉ dùng design token: không mã màu, không lớp giá trị tùy ý, không màu/cỡ chữ gốc của Tailwind.
 * - Chỉ src/lib/api.ts được gọi fetch.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Vitest chạy từ thư mục frontend/. */
const SRC = join(process.cwd(), 'src');

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return listFiles(p);
    return /\.(ts|tsx|css)$/.test(e.name) && !/\.spec\.tsx?$/.test(e.name) ? [p] : [];
  });
}

/** Bỏ khối @theme { ... } (nơi khai báo token) khỏi CSS trước khi quét. */
function stripTheme(css: string): string {
  return css.replace(/@theme\s*\{[\s\S]*?\n\}/, '');
}

const files = listFiles(SRC).map((p) => {
  const raw = readFileSync(p, 'utf8');
  return { path: relative(SRC, p), text: p.endsWith('.css') ? stripTheme(raw) : raw };
});

function offenders(re: RegExp): string[] {
  return files.flatMap(({ path, text }) =>
    text.split('\n').flatMap((line, i) => (re.test(line) ? [`${path}:${i + 1}: ${line.trim()}`] : [])),
  );
}

const TW_COLORS =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black';

describe('quy ước giao diện', () => {
  it('không có mã màu hex hay rgb ngoài khối @theme', () => {
    expect(offenders(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/)).toEqual([]);
  });

  it('không có lớp giá trị tùy ý cho chữ, nền, viền', () => {
    expect(offenders(/\b(text|bg|border)-\[/)).toEqual([]);
  });

  it('không dùng bảng màu gốc của Tailwind', () => {
    const re = new RegExp(`\\b(text|bg|border|ring|fill|stroke|outline|divide|from|to|via|placeholder)-(${TW_COLORS})(-\\d{2,3})?\\b`);
    expect(offenders(re)).toEqual([]);
  });

  it('không dùng cỡ chữ gốc của Tailwind (text-sm, text-lg…)', () => {
    expect(offenders(/\btext-(xs|sm|base|lg|xl|[2-9]xl)\b/)).toEqual([]);
  });

  it('chỉ src/lib/api.ts gọi fetch', () => {
    const callers = files.filter(({ text }) => /\bfetch\(/.test(text)).map(({ path }) => path);
    expect(callers).toEqual(['lib/api.ts']);
  });

  // Đổi tên sản phẩm (docs/lo-trinh.md): tên hiển thị chỉ lấy từ TEN_SAN_PHAM trong src/lib/ten-san-pham.ts.
  // Khóa lưu token 'interviewhub.token' (chữ thường, không hiển thị) không tính: đổi khóa sẽ đăng xuất mọi người.
  it('không còn tên cũ "InterviewHub" trong mã giao diện', () => {
    expect(offenders(/InterviewHub/)).toEqual([]);
  });
});

// Playwright không typecheck dữ liệu giả trong e2e/: quét để vai trò hướng cũ không lọt lại (spec don-dep-huong-cu, tiêu chí 12).
describe('dữ liệu giả trong e2e/', () => {
  const E2E = join(process.cwd(), 'e2e');
  const e2eFiles = readdirSync(E2E)
    .filter((n) => n.endsWith('.ts'))
    .map((n) => ({ path: `e2e/${n}`, text: readFileSync(join(E2E, n), 'utf8') }));

  it('chỉ dùng vai trò mới JOB_SEEKER | ADMIN, không còn CANDIDATE / INTERVIEWER', () => {
    const bad = e2eFiles.flatMap(({ path, text }) =>
      text.split('\n').flatMap((line, i) => (/\b(CANDIDATE|INTERVIEWER)\b/.test(line) ? [`${path}:${i + 1}`] : [])),
    );
    expect(bad).toEqual([]);
  });
});

describe('design token trong globals.css', () => {
  const css = readFileSync(join(SRC, 'app/globals.css'), 'utf8');
  const colors = [
    'primary', 'primary-text', 'primary-container', 'accent', 'accent-container', 'error', 'error-container',
    'success', 'success-container', 'surface', 'surface-container', 'surface-container-low', 'on-surface-variant',
    'outline', 'outline-strong', 'code-surface',
    'on-primary', 'on-primary-container', 'on-accent', 'on-accent-container', 'on-error', 'on-error-container',
    'on-success', 'on-success-container', 'on-surface', 'on-code-surface',
  ];
  const sizes = [
    'display-lg', 'display-lg-mobile', 'headline-lg', 'headline-md', 'title-md', 'body-lg', 'body-md', 'body-sm',
    'label-lg', 'label-sm', 'mono-md', 'mono-sm',
  ];
  const spacing = ['gutter-xs', 'gutter-sm', 'gutter-md', 'gutter-lg', 'gutter-xl', 'section', 'page-margin'];
  const radius = ['sm', 'md', 'lg'];

  it.each(colors)('có màu --color-%s', (n) => expect(css).toMatch(new RegExp(`--color-${n}:`)));
  it.each(sizes)('có cỡ chữ --text-%s', (n) => expect(css).toMatch(new RegExp(`--text-${n}:`)));
  it.each(spacing)('có khoảng cách --spacing-%s', (n) => expect(css).toMatch(new RegExp(`--spacing-${n}:`)));
  it.each(radius)('có bo góc --radius-%s', (n) => expect(css).toMatch(new RegExp(`--radius-${n}:`)));
});
