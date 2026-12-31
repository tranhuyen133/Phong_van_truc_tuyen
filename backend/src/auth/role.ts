import type { UserRole } from '@prisma/client';

/** 3 vai trò, khớp enum UserRole (cột users.role). JOB_SEEKER = người tìm việc; ADMIN = quản trị; INTERVIEWER = phỏng vấn viên, chỉ ADMIN cấp. */
export const ROLES = ['JOB_SEEKER', 'ADMIN', 'INTERVIEWER'] as const satisfies readonly UserRole[];
export type Role = (typeof ROLES)[number];

/**
 * Nội dung JWT: chỉ định danh. Vai trò KHÔNG nằm trong token: RolesGuard đọc users.role ở mỗi request (spec don-dep-huong-cu, cách C).
 * (vai-tro-cu) Token cũ còn trường role (CANDIDATE…) vẫn hợp lệ; trường đó bị bỏ qua.
 */
export interface JwtPayload {
  sub: string;
  email: string;
}

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}
