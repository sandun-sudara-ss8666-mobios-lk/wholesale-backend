import { Module } from '@nestjs/common';
import { ShopDeliveryDistrictsService } from './shop-delivery-districts.service';
import { ShopDeliveryDistrictsController } from './shop-delivery-districts.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShopDeliveryDistrict } from './entities/shop-delivery-district.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ShopDeliveryDistrict])],
  controllers: [ShopDeliveryDistrictsController],
  providers: [ShopDeliveryDistrictsService],
})
export class ShopDeliveryDistrictsModule {}
