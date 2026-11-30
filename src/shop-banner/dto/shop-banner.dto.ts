import { Type } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  ValidateNested
} from 'class-validator';
import { BannerDto } from './banner.dto';

export class ShopBannerDto {
  @IsNumber()
  shop_id: number;

  @IsOptional()
  vendor_bundle_id : number;

  @ValidateNested({ each: true })
  @Type(() => BannerDto)
  banners: BannerDto[];
}
