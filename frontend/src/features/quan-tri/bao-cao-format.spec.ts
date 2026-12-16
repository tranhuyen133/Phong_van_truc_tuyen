import { describe, expect, it } from 'vitest';
import type { AdminReport } from '@/lib/api';
import { csvFileName, presetRange, rangeDays, reportCsv, vnToday } from './bao-cao-format';

// specs/bao-cao-quan-tri (FR-47).
describe('vnToday', () => {
  it('ngày theo giờ VN: 17:30 UTC đã là ngày hôm sau ở VN', () => {
    expect(vnToday(new Date('2026-12-16T16:59:00Z'))).toBe('2026-12-16');
    expect(vnToday(new Date('2026-12-16T17:30:00Z'))).toBe('2026-12-17');
  });
});

describe('presetRange', () => {
  it('7 ngày, 30 ngày tính cả hôm nay; tháng này từ ngày 1', () => {
    expect(presetRange('7d', '2026-12-16')).toEqual({ from: '2026-12-10', to: '2026-12-16' });
    expect(presetRange('30d', '2026-12-16')).toEqual({ from: '2026-11-17', to: '2026-12-16' });
    expect(presetRange('month', '2026-12-16')).toEqual({ from: '2026-12-01', to: '2026-12-16' });
    expect(presetRange('7d', '2026-03-02')).toEqual({ from: '2026-02-24', to: '2026-03-02' });
  });
});

describe('rangeDays', () => {
  it('đếm cả hai đầu', () => {
    expect(rangeDays('2026-12-16', '2026-12-16')).toBe(1);
    expect(rangeDays('2025-12-16', '2026-12-16')).toBe(366);
  });
});

const REPORT: AdminReport = {
  from: '2026-12-01',
  to: '2026-12-02',
  totals: { sessions: 5, completed: 4, completionRate: 80, aiCostUsd: 0.1234, activeUsers: 3 },
  days: [
    { day: '2026-12-01', sessions: 2, completed: 2, aiCostUsd: 0.1, activeUsers: 2 },
    { day: '2026-12-02', sessions: 3, completed: 2, aiCostUsd: 0.0234, activeUsers: 2 },
  ],
};

describe('reportCsv', () => {
  it('có BOM, đúng cột, mỗi ngày một dòng, dòng Tổng; chỉ số, không email', () => {
    const csv = reportCsv(REPORT);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Ngày,Số buổi,Hoàn thành,Tỷ lệ hoàn thành (%),Chi phí AI (USD),Người hoạt động',
      '2026-12-01,2,2,100,0.1,2',
      '2026-12-02,3,2,66.7,0.0234,2',
      'Tổng,5,4,80,0.1234,3',
      '',
    ]);
    expect(csv).not.toContain('@');
  });

  it('tên file theo khoảng', () => {
    expect(csvFileName(REPORT)).toBe('bao-cao-2026-12-01-2026-12-02.csv');
  });
});
