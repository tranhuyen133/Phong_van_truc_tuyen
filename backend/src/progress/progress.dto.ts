import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class ProgressQueryDto {
  @IsOptional()
  @IsUUID()
  trackId?: string;

  /** Không gửi = buổi hỏi đáp. Tiêu chí hai loại khác nhau nên không gộp. */
  @IsOptional()
  @IsIn(['VERBAL', 'CODE'], { message: 'Loại buổi không hợp lệ' })
  mode?: 'VERBAL' | 'CODE';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(30)
  limit?: number;
}
