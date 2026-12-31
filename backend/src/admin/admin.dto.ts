import { IsOptional, Matches } from 'class-validator';

export class UsageQueryDto {
  /** 'YYYY-MM' theo giờ Việt Nam; không gửi = tháng hiện tại. Khoảng hợp lệ kiểm ở service (cần biết "hôm nay"). */
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Tháng phải có dạng YYYY-MM' })
  month?: string;
}
