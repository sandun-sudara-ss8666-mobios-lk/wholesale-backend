import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { Auditable } from 'src/common/base-entity';
import { BOOLEAN_TYPE } from 'src/utils/types';

export class CreateTemplatePageDto extends Auditable {
  @IsOptional()
  name: string;

  @IsOptional()
  path: string;

  @IsArray()
  components: Record<string, any>[];

  @IsOptional()
  preview_image?: string;

  @IsOptional()
  notes?: string;

  @IsOptional()
  is_active?: BOOLEAN_TYPE;

  @IsOptional()
  vendor_id?: number;

  @IsOptional()
  template_id: number;
}
