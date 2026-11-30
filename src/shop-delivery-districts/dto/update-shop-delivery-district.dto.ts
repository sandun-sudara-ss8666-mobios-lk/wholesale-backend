import { PartialType } from '@nestjs/mapped-types';
import { CreateShopDeliveryDistrictDto } from './create-shop-delivery-district.dto';

export class UpdateShopDeliveryDistrictDto extends PartialType(CreateShopDeliveryDistrictDto) {}
