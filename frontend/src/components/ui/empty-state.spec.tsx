import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './empty-state';

describe('EmptyState (FR-44 khối 5)', () => {
  it('hiện tiêu đề, nội dung và hành động', () => {
    render(
      <EmptyState icon="forum" title="Chưa có buổi nào" action={<a href="/x">Bắt đầu</a>}>
        Luyện buổi đầu tiên nhé.
      </EmptyState>,
    );
    expect(screen.getByRole('heading', { name: 'Chưa có buổi nào' })).toBeInTheDocument();
    expect(screen.getByText('Luyện buổi đầu tiên nhé.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bắt đầu' })).toHaveAttribute('href', '/x');
  });

  it('không có tiêu đề, không có hành động: chỉ hiện nội dung', () => {
    render(<EmptyState icon="forum">Chưa có gì.</EmptyState>);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByText('Chưa có gì.')).toBeInTheDocument();
  });
});
