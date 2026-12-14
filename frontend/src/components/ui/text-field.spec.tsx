import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PasswordField, TextField } from './text-field';

describe('TextField', () => {
  it('nhãn gắn với ô nhập', () => {
    render(<TextField label="Email" name="email" />);
    expect(screen.getByLabelText('Email')).toHaveAttribute('name', 'email');
  });

  it('khi có lỗi: ô nhập aria-invalid, câu báo lỗi đọc được và gắn với ô', () => {
    render(<TextField label="Email" name="email" error="Email không hợp lệ" />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Email không hợp lệ');
  });

  it('không lỗi thì không có aria-invalid', () => {
    render(<TextField label="Email" name="email" />);
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid');
  });
});

describe('PasswordField', () => {
  it('mặc định ẩn mật khẩu, bấm nút để hiện rồi ẩn lại', async () => {
    render(<PasswordField label="Mật khẩu" name="password" />);
    const input = screen.getByLabelText('Mật khẩu');
    expect(input).toHaveAttribute('type', 'password');

    await userEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(input).toHaveAttribute('type', 'text');

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
    expect(input).toHaveAttribute('type', 'password');
  });
});
