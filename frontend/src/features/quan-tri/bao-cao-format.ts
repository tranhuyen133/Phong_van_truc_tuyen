import type { AdminReport } from '@/lib/api';

/** FR-47 (specs/bao-cao-quan-tri): hàm thuần cho trang báo cáo. */

export type ReportPreset = '7d' | '30d' | 'month' | 'custom';
export const MAX_RANGE_DAYS = 366;
const DAY_MS = 86_400_000;
const VN_MS = 7 * 60 * 60 * 1000;

/** Hôm nay theo giờ VN, 'YYYY-MM-DD'. */
export function vnToday(now: Date = new Date()): string {
  return new Date(now.getTime() + VN_MS).toISOString().slice(0, 10);
}

const shift = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** Khoảng của nút chọn nhanh, tính cả hôm nay. */
export function presetRange(preset: Exclude<ReportPreset, 'custom'>, today: string): { from: string; to: string } {
  if (preset === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  return { from: shift(today, preset === '7d' ? -6 : -29), to: today };
}

/** Số ngày trong khoảng, tính cả hai đầu. */
export function rangeDays(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
}

const rate = (completed: number, sessions: number) => (sessions > 0 ? Math.round((completed / sessions) * 1000) / 10 : 0);

function cell(v: string | number): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV (UTF-8 có BOM cho Excel): mỗi ngày một dòng và dòng Tổng. Chỉ có số liệu tổng. */
export function reportCsv(r: AdminReport): string {
  const rows: (string | number)[][] = [
    ['Ngày', 'Số buổi', 'Hoàn thành', 'Tỷ lệ hoàn thành (%)', 'Chi phí AI (USD)', 'Người hoạt động'],
    ...r.days.map((d) => [d.day, d.sessions, d.completed, rate(d.completed, d.sessions), d.aiCostUsd, d.activeUsers]),
    ['Tổng', r.totals.sessions, r.totals.completed, r.totals.completionRate, r.totals.aiCostUsd, r.totals.activeUsers],
  ];
  return `﻿${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

export const csvFileName = (r: AdminReport) => `bao-cao-${r.from}-${r.to}.csv`;
