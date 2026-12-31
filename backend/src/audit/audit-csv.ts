import type { AdminAction, AdminTargetType } from '@prisma/client';
import { vnClock } from '../common/vn-time.js';

/** Nhãn trong file CSV. Giữ khớp với `nhat-ky-format.ts` của frontend; thiếu loại nào thì TypeScript báo lỗi. */
const ACTION: Record<AdminAction, string> = {
  PRO_GRANT: 'Cấp Pro',
  TRACK_CREATE: 'Thêm vị trí',
  TRACK_UPDATE: 'Sửa vị trí',
  CRITERION_CREATE: 'Thêm tiêu chí',
  CRITERION_UPDATE: 'Sửa tiêu chí',
  CRITERIA_REORDER: 'Đổi thứ tự tiêu chí',
  QUESTION_CREATE: 'Thêm đề',
  QUESTION_UPDATE: 'Sửa đề',
  USER_ROLE_CHANGE: 'Đổi vai trò',
  WORKSPACE_UPDATE: 'Sửa cài đặt',
  MEMBER_INVITE: 'Mời thành viên',
  MEMBER_INVITE_CANCEL: 'Hủy lời mời',
  SCORECARD_CREATE: 'Thêm mẫu scorecard',
  SCORECARD_UPDATE: 'Sửa mẫu scorecard',
  SCORECARD_DELETE: 'Xóa mẫu scorecard',
  AUDIT_EXPORT: 'Xuất dữ liệu',
};

const TARGET: Record<AdminTargetType, string> = {
  USER: 'Người dùng',
  TRACK: 'Vị trí',
  CRITERION: 'Tiêu chí',
  QUESTION: 'Đề',
  WORKSPACE: 'Tổ chức',
  INVITE: 'Lời mời',
  SCORECARD: 'Mẫu scorecard',
};

/** Bọc nháy kép; ô bắt đầu bằng ký tự công thức thì thêm nháy đơn để Excel coi là chữ. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** 'dd/MM/yyyy HH:mm' giờ VN. */
function vnTime(at: Date): string {
  const [day, time] = vnClock(at).toISOString().split('T');
  return `${day.split('-').reverse().join('/')} ${time.slice(0, 5)}`;
}

export interface AuditCsvRow {
  action: AdminAction;
  targetType: AdminTargetType;
  targetId: string;
  createdAt: Date;
  actor: { name: string } | null;
}

/** BOM ở đầu để Excel đọc đúng dấu tiếng Việt. */
export function auditCsv(rows: AuditCsvRow[]): string {
  const lines = [
    ['Thời gian', 'Người thực hiện', 'Thao tác', 'Loại đối tượng', 'Mã đối tượng'],
    ...rows.map((r) => [vnTime(r.createdAt), r.actor?.name ?? 'Tài khoản đã xóa', ACTION[r.action], TARGET[r.targetType], r.targetId]),
  ];
  return '\uFEFF' + lines.map((l) => `${l.map(cell).join(',')}\r\n`).join('');
}
