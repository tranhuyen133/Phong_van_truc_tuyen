import { readFile } from 'node:fs/promises';
import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/bao-cao-quan-tri (FR-47): báo cáo theo khoảng ngày và xuất CSV; API giả, desktop 1366 và mobile 390. */

const ADMIN = { id: 'a1', email: 'quantri@demo.vn', name: 'Quản trị', role: 'ADMIN', emailVerified: true };
/** Thân các lời gọi GET /admin/report (from, to). */
const asked: { from: string; to: string }[] = [];

function report(from: string, to: string) {
  const days: { day: string; sessions: number; completed: number; aiCostUsd: number; activeUsers: number }[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`), i = 0; t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000, i++) {
    const sessions = [3, 5, 0, 8, 6, 4, 7][i % 7];
    days.push({ day: new Date(t).toISOString().slice(0, 10), sessions, completed: Math.floor(sessions * 0.75), aiCostUsd: sessions * 0.031, activeUsers: Math.ceil(sessions / 2) });
  }
  const sessions = days.reduce((n, d) => n + d.sessions, 0);
  const completed = days.reduce((n, d) => n + d.completed, 0);
  return {
    from,
    to,
    totals: {
      sessions,
      completed,
      completionRate: sessions ? Math.round((completed / sessions) * 1000) / 10 : 0,
      aiCostUsd: Math.round(days.reduce((n, d) => n + d.aiCostUsd, 0) * 10_000) / 10_000,
      activeUsers: 14,
    },
    days,
  };
}

async function backend(route: Route) {
  const req = route.request();
  const url = new URL(req.url());
  const path = url.pathname.replace(/^\/api/, '');
  const json = (status: number, body?: unknown) =>
    route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
  if (path === '/auth/me') return json(200, ADMIN);
  if (path === '/notifications/unread-count') return json(200, { count: 0 });
  if (path === '/admin/usage') {
    return json(200, { month: '2026-12', budgetUsd: 20, spentUsd: 3.4, percent: 17, aiEnabled: true, byPurpose: [], sessionsByDay: [] });
  }
  if (path === '/admin/billing/orders') return json(404, { statusCode: 404, message: 'Không cần cho test này' });
  if (path === '/admin/report') {
    const from = url.searchParams.get('from') ?? '';
    const to = url.searchParams.get('to') ?? '';
    asked.push({ from, to });
    return json(200, report(from, to));
  }
  return json(404, { statusCode: 404, message: `Không có ${req.method()} ${path}` });
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  asked.length = 0;
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) errors.push(msg.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/**', backend);
  await page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));
});

test.afterEach(async ({ page }) => {
  const width = page.viewportSize()?.width ?? 0;
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth, 'không được cuộn ngang').toBeLessThanOrEqual(width);
  expect(errors, 'console không có lỗi').toEqual([]);
});

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/${name}.png`, fullPage: true });
}

test('Quản trị → Báo cáo theo khoảng ngày → 7 ngày qua → Xuất CSV tải được file chỉ có số', async ({ page }) => {
  await page.goto('/quan-tri');
  await page.getByRole('link', { name: 'Báo cáo theo khoảng ngày' }).click();
  await expect(page).toHaveURL(/\/quan-tri\/bao-cao$/);
  await expect(page.getByLabel('Chỉ số tổng')).toBeVisible();
  // Bản dev (StrictMode) chạy hiệu ứng hai lần: mọi lời gọi phải cùng một khoảng 30 ngày.
  expect(asked.length).toBeGreaterThan(0);
  expect(new Set(asked.map((q) => `${q.from}..${q.to}`)).size).toBe(1);
  expect(asked[0].to).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  await page.getByRole('radio', { name: '7 ngày qua' }).click();
  await expect(page.getByRole('list', { name: 'Số buổi theo ngày' }).getByRole('listitem')).toHaveCount(7);
  await page.waitForTimeout(400); // chờ hiệu ứng đổi màu nút chọn xong rồi mới chụp
  await shot(page, '77-bao-cao-quan-tri');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất CSV' }).click()]);
  const last = asked[asked.length - 1];
  expect(download.suggestedFilename()).toBe(`bao-cao-${last.from}-${last.to}.csv`);
  const csv = await readFile(await download.path(), 'utf8');
  const lines = csv.replace(/^﻿/, '').trim().split('\r\n');
  expect(lines[0]).toBe('Ngày,Số buổi,Hoàn thành,Tỷ lệ hoàn thành (%),Chi phí AI (USD),Người hoạt động');
  expect(lines).toHaveLength(9);
  expect(lines[8].startsWith('Tổng,')).toBe(true);
  expect(csv).not.toContain('@');
});
