import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  it('mặc định là type="button" để không vô tình gửi form', () => {
    render(<Button>Lưu</Button>);
    expect(screen.getByRole('button', { name: 'Lưu' })).toHaveAttribute('type', 'button');
  });

  it('gọi onClick khi bấm', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Lưu</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('khi đang gửi: bị khóa, báo aria-busy, không gọi onClick', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Đăng nhập
      </Button>,
    );
    const btn = screen.getByRole('button', { name: /Đăng nhập/ });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});
