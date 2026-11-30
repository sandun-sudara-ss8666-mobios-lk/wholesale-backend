import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { ShopDeliveryDistrictsService } from './shop-delivery-districts.service';
import { CreateShopDeliveryDistrictDto as CreateShopDeliveryDistrictDto } from './dto/create-shop-delivery-district.dto';
import { UpdateShopDeliveryDistrictDto as UpdateShopDeliveryDistrictDto } from './dto/update-shop-delivery-district.dto';

@Controller('shop-delivery-districts')
export class ShopDeliveryDistrictsController {
  constructor(private readonly shopDeliveryDistrictsService: ShopDeliveryDistrictsService) {}

  @Post()
  create(@Body() createShopDeliveryDistrictDto: CreateShopDeliveryDistrictDto) {
    return this.shopDeliveryDistrictsService.create(createShopDeliveryDistrictDto);
  }

  @Get()
  findAll() {
    return this.shopDeliveryDistrictsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.shopDeliveryDistrictsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateShopDeliveryDistrictDto: UpdateShopDeliveryDistrictDto) {
    return this.shopDeliveryDistrictsService.update(+id, updateShopDeliveryDistrictDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.shopDeliveryDistrictsService.remove(+id);
  }
}
