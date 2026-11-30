import { Injectable } from '@nestjs/common';
import { CreateShopDeliveryDistrictDto } from './dto/create-shop-delivery-district.dto';
import { UpdateShopDeliveryDistrictDto } from './dto/update-shop-delivery-district.dto';

@Injectable()
export class ShopDeliveryDistrictsService {
  create(createShopDeliveryDistrictDto: CreateShopDeliveryDistrictDto) {
    return 'This action adds a new shopDeliveryDistrict';
  }

  findAll() {
    return `This action returns all shopDeliveryDistricts`;
  }

  findOne(id: number) {
    return `This action returns a #${id} shopDeliveryDistrict`;
  }

  update(id: number, updateshopDeliveryDistrictDto: UpdateShopDeliveryDistrictDto) {
    return `This action updates a #${id} shopDeliveryDistrict`;
  }

  remove(id: number) {
    return `This action removes a #${id} shopDeliveryDistrict`;
  }
}
