import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Checkbox } from './checkbox';

describe('Checkbox', () => {
  it('bấm vào nhãn thì đánh dấu ô', async () => {
    render(<Checkbox label="Ghi nhớ đăng nhập" name="remember" />);
    const box = screen.getByRole('checkbox', { name: 'Ghi nhớ đăng nhập' });
    expect(box).not.toBeChecked();
    await userEvent.click(screen.getByText('Ghi nhớ đăng nhập'));
    expect(box).toBeChecked();
  });

  it('hiện lỗi gắn với ô', () => {
    render(<Checkbox label="Tôi đủ 16 tuổi" name="age" error="Bạn cần xác nhận đủ 16 tuổi" />);
    const box = screen.getByRole('checkbox', { name: 'Tôi đủ 16 tuổi' });
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAccessibleDescription('Bạn cần xác nhận đủ 16 tuổi');
  });
});
