import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateTemplateStatusDto {
  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null ? Number(value) : value,
  )
  id?: number;

  @IsOptional()
  @IsString()
  template_code?: string;

  @IsNotEmpty({ message: 'isActive status is required' })
  @Transform(({ value }) => {
    if (value === 'true' || value === true || value === 1 || value === '1')
      return true;
    if (value === 'false' || value === false || value === 0 || value === '0')
      return false;
    return value;
  })
  @IsBoolean()
  isActive: boolean;
}
