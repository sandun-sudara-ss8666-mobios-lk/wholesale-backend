import {
  IsString,
  IsEnum,
  IsBoolean,
  IsOptional,
  IsNumber,
  IsNotEmpty,
} from 'class-validator';
import { CATEGORY_BANNER_TYPE, CLICKACTION } from 'src/utils/types';

export class GetCategoryBannerDto {
  @IsOptional()
  id: number;

  @IsOptional()
  @IsEnum(CATEGORY_BANNER_TYPE)
  type: CATEGORY_BANNER_TYPE;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsNotEmpty()
  page: number;

  @IsNotEmpty()
  limit: number;
}
