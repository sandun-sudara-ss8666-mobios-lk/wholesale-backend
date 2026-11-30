import { PartialType } from '@nestjs/mapped-types';
import { CreateShopBannerDto } from './create-shop-banner.dto';

export class UpdateShopBannerDto extends PartialType(CreateShopBannerDto) {}
