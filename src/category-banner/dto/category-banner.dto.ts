import {
  IsString,
  IsEnum,
  IsBoolean,
  IsOptional,
  IsNumber,
} from 'class-validator';
import { CATEGORY_BANNER_TYPE, CLICKACTION } from 'src/utils/types';

export class CategoryBannerDto {

  @IsOptional()
  id: number;

  @IsString()
  @IsOptional()
  url: string;

  @IsString()
  @IsOptional()
  image: string;

  @IsEnum(CATEGORY_BANNER_TYPE)
  type: CATEGORY_BANNER_TYPE;

  @IsEnum(CLICKACTION)
  @IsOptional()
  click_action?: CLICKACTION = CLICKACTION.NEW_TAB;

  @IsBoolean()
  @IsOptional()
  is_active?: boolean = false;

  @IsNumber()
  @IsOptional()
  category_id?: number;

  @IsNumber()
  @IsOptional()
  sub_category_id?: number;
}
