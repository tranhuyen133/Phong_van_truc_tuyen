import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';

export class GrantInterviewerDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Email không hợp lệ' })
  @MaxLength(255)
  email!: string;
}
