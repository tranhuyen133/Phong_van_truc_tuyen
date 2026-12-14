import { OrgRole } from '@prisma/client';

/** 3 vai trò của hệ thống. CANDIDATE = người tìm việc, không thuộc tổ chức nào. */
export const ROLES = ['ADMIN', 'INTERVIEWER', 'CANDIDATE'] as const;
export type Role = (typeof ROLES)[number];

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

/** Vai trò hiệu lực = quyền cao nhất trong các membership; không có membership → CANDIDATE. */
export function resolveRole(orgRoles: readonly OrgRole[]): Role {
  if (orgRoles.includes(OrgRole.ADMIN)) return 'ADMIN';
  if (orgRoles.includes(OrgRole.INTERVIEWER)) return 'INTERVIEWER';
  return 'CANDIDATE';
}
