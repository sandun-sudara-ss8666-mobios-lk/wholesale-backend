import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { CLICKACTION } from 'src/utils/types';

export class BannerDto {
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

  @IsOptional()
  @IsBoolean()
  is_active: boolean;

  @IsOptional()
  is_approved: string;
}
