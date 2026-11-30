import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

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
  @IsString()
  image?: string;
}
