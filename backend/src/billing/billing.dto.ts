import type { PaymentStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateOrderDto {
  @IsString()
  @MaxLength(20)
  planCode!: string;
}

export class AdminOrdersQueryDto {
  /** 'YYYY-MM' theo giờ Việt Nam; không gửi = tháng hiện tại. */
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Tháng phải có dạng YYYY-MM' })
  month?: string;

  @IsOptional()
  @IsIn(['PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'FAILED', 'AMOUNT_MISMATCH'], { message: 'Trạng thái không hợp lệ' })
  status?: PaymentStatus;
}

export class AdminGrantDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email!: string;

  @IsInt()
  @Min(1)
  @Max(365)
  days!: number;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}
