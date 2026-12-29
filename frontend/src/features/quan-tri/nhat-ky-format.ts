import type { BadgeTone } from '@/components/ui/badge';
import type { AdminAction, AdminTargetType } from '@/lib/api';

const VN_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const p = (n: number) => String(n).padStart(2, '0');

/** Giờ Việt Nam, 'dd/MM/yyyy HH:mm'. */
export function vnDateTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + VN_MS);
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** `days` ngày gần nhất theo giờ VN, tính cả hôm nay; 30 khớp mặc định của backend. */
export function defaultRange(now: Date = new Date(), days = 30): { from: string; to: string } {
  const today = new Date(now.getTime() + VN_MS);
  const to = today.toISOString().slice(0, 10);
  const from = new Date(Date.parse(`${to}T00:00:00.000Z`) - (days - 1) * DAY_MS).toISOString().slice(0, 10);
  return { from, to };
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}

export const ACTION_LABEL: Record<AdminAction, { label: string; tone: BadgeTone }> = {
  PRO_GRANT: { label: 'Cấp Pro', tone: 'accent' },
  TRACK_CREATE: { label: 'Thêm vị trí', tone: 'success' },
  TRACK_UPDATE: { label: 'Sửa vị trí', tone: 'primary' },
  CRITERION_CREATE: { label: 'Thêm tiêu chí', tone: 'success' },
  CRITERION_UPDATE: { label: 'Sửa tiêu chí', tone: 'primary' },
  CRITERIA_REORDER: { label: 'Đổi thứ tự tiêu chí', tone: 'primary' },
  QUESTION_CREATE: { label: 'Thêm đề', tone: 'success' },
  QUESTION_UPDATE: { label: 'Sửa đề', tone: 'primary' },
  USER_ROLE_CHANGE: { label: 'Đổi vai trò', tone: 'accent' },
  WORKSPACE_UPDATE: { label: 'Sửa cài đặt', tone: 'primary' },
  MEMBER_INVITE: { label: 'Mời thành viên', tone: 'success' },
  MEMBER_INVITE_CANCEL: { label: 'Hủy lời mời', tone: 'neutral' },
  SCORECARD_CREATE: { label: 'Thêm mẫu scorecard', tone: 'success' },
  SCORECARD_UPDATE: { label: 'Sửa mẫu scorecard', tone: 'primary' },
  SCORECARD_DELETE: { label: 'Xóa mẫu scorecard', tone: 'error' },
  AUDIT_EXPORT: { label: 'Xuất dữ liệu', tone: 'neutral' },
};

export const TARGET_LABEL: Record<AdminTargetType, string> = {
  USER: 'Người dùng',
  TRACK: 'Vị trí',
  CRITERION: 'Tiêu chí',
  QUESTION: 'Đề',
  WORKSPACE: 'Tổ chức',
  INVITE: 'Lời mời',
  SCORECARD: 'Mẫu scorecard',
};
