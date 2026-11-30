import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateTemplateDto {
  @IsNotEmpty({ message: 'Template ID (id) is required' })
  @Transform(({ value }) =>
    value !== undefined && value !== null ? Number(value) : value,
  )
  id: number;

  @IsOptional()
  @IsString()
  template_code?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  image?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true || value === 1 || value === '1')
      return true;
    if (value === 'false' || value === false || value === 0 || value === '0')
      return false;
    return value;
  })
  isActive?: boolean;
}
