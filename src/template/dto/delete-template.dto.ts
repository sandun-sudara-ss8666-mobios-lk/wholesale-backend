import { IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class DeleteTemplateDto {
  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null ? Number(value) : value,
  )
  id?: number;

  @IsOptional()
  @IsString()
  template_code?: string;
}
