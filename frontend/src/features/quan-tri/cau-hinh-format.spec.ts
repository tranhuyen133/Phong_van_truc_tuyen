import { describe, expect, it } from 'vitest';
import type { AdminCriterion } from '@/lib/api';
import { activationBlock, countedActive, moveId, SCOPE_LABEL } from './cau-hinh-format';

function c(over: Partial<AdminCriterion>): AdminCriterion {
  return { id: 'x', key: 'k', nameVi: 'n', nameEn: 'n', description: 'd', appliesTo: 'VERBAL', sortOrder: 0, active: true, ...over };
}

describe('cau-hinh-format (FR-21)', () => {
  it('countedActive: chỉ đếm tiêu chí ALL/VERBAL đang bật', () => {
    expect(
      countedActive([c({ appliesTo: 'ALL' }), c({}), c({ active: false }), c({ appliesTo: 'CODE' }), c({ appliesTo: 'VOICE' })]),
    ).toBe(2);
  });

  it('activationBlock: vị trí tắt và < 3 tiêu chí → lý do; đủ 3 hoặc đang bật → null', () => {
    expect(activationBlock({ active: false, criteria: [c({}), c({})] })).toBe('Cần ít nhất 3 tiêu chí hỏi đáp đang bật (hiện có 2).');
    expect(activationBlock({ active: false, criteria: [c({}), c({}), c({})] })).toBeNull();
    expect(activationBlock({ active: true, criteria: [] })).toBeNull();
  });

  it('moveId: đổi chỗ với hàng xóm; ở mép thì giữ nguyên', () => {
    expect(moveId(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveId(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    expect(moveId(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(moveId(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c']);
  });

  it('SCOPE_LABEL có đủ 4 loại', () => {
    expect(Object.keys(SCOPE_LABEL).sort()).toEqual(['ALL', 'CODE', 'VERBAL', 'VOICE']);
  });
});
