import { Transform } from 'class-transformer';
import { Equals, IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  @MaxLength(255)
  email: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Tên không được để trống' })
  @MaxLength(120)
  name: string;

  @IsString()
  @MinLength(8, { message: 'Mật khẩu tối thiểu 8 ký tự' })
  @MaxLength(128)
  password: string;

  /** FR-01a: chỉ phục vụ người từ 16 tuổi. */
  @Equals(true, { message: 'Bạn cần xác nhận đã đủ 16 tuổi' })
  ageConfirmed: boolean;
}

export class LoginDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @IsString()
  @MaxLength(128)
  password: string;
}

export class EmailOnlyDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  @MaxLength(255)
  email: string;
}

export class TokenDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  token: string;
}

export class ResetPasswordDto extends TokenDto {
  @IsString()
  @MinLength(8, { message: 'Mật khẩu tối thiểu 8 ký tự' })
  @MaxLength(128)
  password: string;
}

export class PasswordDto {
  @IsString()
  @MinLength(1, { message: 'Nhập mật khẩu' })
  @MaxLength(128)
  password: string;
}

/** spec ho-so-mat-khau: sửa họ tên, cùng luật với `RegisterDto.name`. */
export class UpdateProfileDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Tên không được để trống' })
  @MaxLength(120)
  name: string;
}

/** spec ho-so-mat-khau: đổi mật khẩu khi đang đăng nhập. */
export class ChangePasswordDto {
  @IsString()
  @MinLength(1, { message: 'Nhập mật khẩu hiện tại' })
  @MaxLength(128)
  currentPassword: string;

  @IsString()
  @MinLength(8, { message: 'Mật khẩu tối thiểu 8 ký tự' })
  @MaxLength(128)
  newPassword: string;
}
