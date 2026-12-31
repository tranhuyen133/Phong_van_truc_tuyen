import { IsOptional, Matches } from 'class-validator';

export class UsageQueryDto {
  /** 'YYYY-MM' theo giờ Việt Nam; không gửi = tháng hiện tại. Khoảng hợp lệ kiểm ở service (cần biết "hôm nay"). */
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Tháng phải có dạng YYYY-MM' })
  month?: string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** FR-47: khoảng ngày giờ VN, hai đầu đều tính. Ngày có thật, thứ tự, quá hôm nay, độ dài: kiểm ở service. */
export class ReportQueryDto {
  @Matches(DAY, { message: 'Ngày bắt đầu phải có dạng YYYY-MM-DD' })
  from!: string;

  @Matches(DAY, { message: 'Ngày kết thúc phải có dạng YYYY-MM-DD' })
  to!: string;
}
