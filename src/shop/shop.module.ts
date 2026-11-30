import { Module } from '@nestjs/common';
import { ShopService } from './shop.service';
import { ShopController } from './shop.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Shop } from './entities/shop.entity';
import { ShopBanner } from 'src/shop-banner/entities/shop-banner.entity';
import { ShopDeliveryDistrict } from 'src/shop-delivery-districts/entities/shop-delivery-district.entity';
import { ServiceProvider } from 'src/service-provider/entities/service-provider.entity';
import { ApiKeyGuard } from 'src/auth/guards/api-key.guard';

@Module({
  imports: [TypeOrmModule.forFeature([Shop, ShopBanner, ShopDeliveryDistrict, ServiceProvider])],
  controllers: [ShopController],
  providers: [ShopService, ApiKeyGuard],
  exports: [ShopService],
})
export class ShopModule {}
