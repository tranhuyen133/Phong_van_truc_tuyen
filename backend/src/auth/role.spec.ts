import { OrgRole } from '@prisma/client';
import { resolveRole } from './role.js';

describe('resolveRole', () => {
  it('người không thuộc tổ chức nào là CANDIDATE (người tìm việc)', () => {
    expect(resolveRole([])).toBe('CANDIDATE');
  });

  it('thành viên INTERVIEWER là INTERVIEWER', () => {
    expect(resolveRole([OrgRole.INTERVIEWER])).toBe('INTERVIEWER');
  });

  it('có cả ADMIN và INTERVIEWER thì lấy quyền cao nhất là ADMIN', () => {
    expect(resolveRole([OrgRole.INTERVIEWER, OrgRole.ADMIN])).toBe('ADMIN');
  });
});
