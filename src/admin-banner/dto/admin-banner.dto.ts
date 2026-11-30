import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { CLICKACTION, BANNER_TYPE } from 'src/utils/types';

export class AdminBannerDto {
  @IsNumber()
  @IsOptional()
  id?: number;

  @IsString()
  @IsOptional()
  banner_image: string;

  @IsEnum(CLICKACTION)
  @IsOptional()
  click_action: CLICKACTION;

  @IsString()
  @IsOptional()
  url: string;

  @IsEnum(BANNER_TYPE)
  type: BANNER_TYPE = BANNER_TYPE.ADMIN;
}