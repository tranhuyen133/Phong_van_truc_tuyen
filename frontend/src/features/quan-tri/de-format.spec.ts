import { describe, expect, it } from 'vitest';
import type { AdminQuestion } from '@/lib/api';
import { activationBlock, draftFrom, emptyDraft, questionStatus, toContent, validateDraft } from './de-format';

function detail(over: Partial<AdminQuestion> = {}): AdminQuestion {
  return {
    id: 'q1',
    title: 'Tổng hai số',
    bodyMd: 'Đọc a, b.',
    type: 'ALGORITHM',
    difficulty: 'EASY',
    tags: ['cơ bản', 'số'],
    solutionMd: null,
    trackSlugs: ['backend'],
    levels: ['intern'],
    languages: [{ language: 'python', starterCode: '# a', referenceCode: 'print(1)' }],
    tests: [{ input: '1 2', expectedOutput: '3', isHidden: false }],
    active: false,
    verifiedAt: null,
    updatedAt: '2026-12-16T00:00:00.000Z',
    inUse: false,
    ...over,
  };
}

describe('de-format (FR-45)', () => {
  it('draftFrom → toContent giữ nguyên nội dung; thẻ nhập dạng "a, b"', () => {
    const d = draftFrom(detail());
    expect(d.tags).toBe('cơ bản, số');
    expect(toContent({ ...d, tags: ' x , ,y ' })).toEqual({
      title: 'Tổng hai số',
      bodyMd: 'Đọc a, b.',
      type: 'ALGORITHM',
      difficulty: 'EASY',
      tags: ['x', 'y'],
      solutionMd: '',
      trackSlugs: ['backend'],
      levels: ['intern'],
      languages: [{ language: 'python', starterCode: '# a', referenceCode: 'print(1)' }],
      tests: [{ input: '1 2', expectedOutput: '3', isHidden: false }],
    });
  });

  it('validateDraft: lỗi đầu tiên dễ hiểu; đề đủ thì null', () => {
    const ok = draftFrom(detail());
    expect(validateDraft(ok)).toBeNull();
    expect(validateDraft(emptyDraft())).toBe('Nhập tiêu đề.');
    expect(validateDraft({ ...ok, trackSlugs: [] })).toBe('Chọn ít nhất một vị trí.');
    expect(validateDraft({ ...ok, languages: [] })).toBe('Chọn ít nhất một ngôn ngữ.');
    expect(validateDraft({ ...ok, languages: [{ language: 'python', starterCode: '', referenceCode: ' ' }] })).toBe('Nhập đáp án mẫu cho Python.');
    expect(validateDraft({ ...ok, tests: [{ input: '1', expectedOutput: '1', isHidden: true }] })).toBe('Cần ít nhất một test công khai.');
    expect(validateDraft({ ...ok, tests: [{ input: '1', expectedOutput: '', isHidden: false }] })).toBe('Test 1 chưa có output mong đợi.');
  });

  it('questionStatus và activationBlock', () => {
    expect(questionStatus({ active: true, verifiedAt: null }).label).toBe('Đang bật');
    expect(questionStatus({ active: false, verifiedAt: null }).label).toBe('Chưa kiểm');
    expect(questionStatus({ active: false, verifiedAt: '2026-12-16T00:00:00Z' }).label).toBe('Đang tắt');
    expect(activationBlock({ verifiedAt: null }, false)).toBe('Bấm "Chạy thử đáp án" và cho đáp án mẫu qua hết test trước khi bật.');
    expect(activationBlock({ verifiedAt: '2026-12-16T00:00:00Z' }, true)).toBe('Lưu thay đổi trước.');
    expect(activationBlock({ verifiedAt: '2026-12-16T00:00:00Z' }, false)).toBeNull();
  });
});
