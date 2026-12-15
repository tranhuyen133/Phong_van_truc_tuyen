/** Tháng sớm nhất có dữ liệu thanh toán (khớp FIRST_MONTH của backend billing). */
export const FIRST_BILLING_MONTH = '2026-01';

/** 'YYYY-MM' và 11 tháng trước đó (ai_usage cũ hơn 12 tháng đã bị xóa theo FR-15). */
export function last12Months(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

export const monthLabel = (month: string) => `Tháng ${Number(month.slice(5, 7))}/${month.slice(0, 4)}`;
