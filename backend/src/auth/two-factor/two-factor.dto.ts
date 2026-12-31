import { IsJWT, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const SIX_DIGITS = /^\s*\d{6}\s*$/;
const SIX_DIGITS_MESSAGE = 'Mã gồm 6 chữ số';

/** specs/xac-thuc-2-lop: xác nhận bật 2FA. */
export class EnableTwoFactorDto {
  @IsString()
  @Matches(SIX_DIGITS, { message: SIX_DIGITS_MESSAGE })
  code: string;
}

/** Tắt 2FA: mật khẩu + mã 6 số hoặc mã dự phòng. */
export class DisableTwoFactorDto {
  @IsString()
  @MinLength(1, { message: 'Nhập mật khẩu' })
  @MaxLength(128)
  password: string;

  @IsString()
  @MinLength(1, { message: 'Nhập mã xác thực' })
  @MaxLength(20)
  code: string;
}

/** Bước 2 của đăng nhập: vé chờ 2FA + đúng một trong hai loại mã (kiểm ở service). */
export class LoginTwoFactorDto {
  @IsJWT({ message: 'Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại.' })
  ticket: string;

  @IsOptional()
  @IsString()
  @Matches(SIX_DIGITS, { message: SIX_DIGITS_MESSAGE })
  code?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  backupCode?: string;
}
