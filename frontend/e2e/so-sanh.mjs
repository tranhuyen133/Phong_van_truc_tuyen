// Ảnh nhúng dạng base64 vì trang trống (about:blank) không được đọc file:// trên máy.
// Ghép ảnh Stitch (trái) và ảnh chụp thật ở 1366px (phải) thành một ảnh để so.
// Chạy sau `pnpm test:e2e`:  node e2e/so-sanh.mjs   → e2e/anh/so-sanh/*.png
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const STITCH = resolve('../docs/thiet-ke/tai-khoan');
const OURS = resolve('e2e/anh/desktop');
const OUT = resolve('e2e/anh/so-sanh');
const PAIRS = [
  ['dang-nhap', '02-dang-nhap-sai-mat-khau'],
  ['dang-ky', '03-dang-ky'],
  ['xac-thuc-email', '06-xac-thuc-email'],
  ['quen-mat-khau', '08-quen-mat-khau'],
  ['dat-lai-mat-khau', '10-dat-lai-mat-khau'],
  ['tai-khoan-cua-toi', '12-tai-khoan'],
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 600 } });
for (const [stitch, ours] of PAIRS) {
  const img = (p, label) =>
    `<figure><figcaption>${label}</figcaption><img src="data:image/png;base64,${readFileSync(p).toString('base64')}"></figure>`;
  await page.setContent(
    `<style>body{margin:0;display:flex;gap:16px;padding:16px;font:600 20px sans-serif;background:#ddd}
     figure{margin:0;flex:1}img{width:100%;border:1px solid #999;background:#fff}</style>` +
      img(`${STITCH}/${stitch}.png`, `Stitch: ${stitch}`) +
      img(`${OURS}/${ours}.png`, `Thật (1366px): ${ours}`),
  );
  await page.waitForLoadState('load');
  await page.screenshot({ path: `${OUT}/${stitch}.png`, fullPage: true });
}
await browser.close();
console.log(`Đã ghép ${PAIRS.length} ảnh vào ${OUT}`);
