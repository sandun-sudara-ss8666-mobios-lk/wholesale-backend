import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateTemplateDto {
  @IsNotEmpty({ message: 'Template code (template_code) is required' })
  @IsString()
  template_code: string;

  @IsNotEmpty({ message: 'Template name is required' })
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  demo_template_url?: string | null;

  @IsOptional()
  @IsString()
  image?: string;
}
