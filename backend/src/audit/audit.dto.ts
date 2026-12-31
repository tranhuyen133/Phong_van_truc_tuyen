import { AdminAction } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID, Matches } from 'class-validator';

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Bộ lọc dùng chung cho xem và xuất CSV. */
export class AuditFilterDto {
  @IsOptional()
  @IsEnum(AdminAction, { message: 'Loại thao tác không hợp lệ' })
  action?: AdminAction;

  /** 'YYYY-MM-DD' theo giờ Việt Nam, tính cả ngày này. Ngày không có thật (30/02) kiểm ở service. */
  @IsOptional()
  @Matches(DAY, { message: 'Ngày phải có dạng YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(DAY, { message: 'Ngày phải có dạng YYYY-MM-DD' })
  to?: string;

  /** Người thực hiện. */
  @IsOptional()
  @IsUUID('all', { message: 'Người thực hiện không hợp lệ' })
  actorId?: string;
}

export class AuditLogQueryDto extends AuditFilterDto {
  /** id dòng cuối của trang trước. */
  @IsOptional()
  @IsUUID('all', { message: 'Con trỏ không hợp lệ' })
  cursor?: string;
}
