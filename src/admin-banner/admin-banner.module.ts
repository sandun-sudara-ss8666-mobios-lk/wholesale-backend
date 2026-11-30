import { Module } from '@nestjs/common';
import { AdminBannerService } from './admin-banner.service';
import { AdminBannerController } from './admin-banner.controller';
import { ShopBanner } from 'src/shop-banner/entities/shop-banner.entity';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [TypeOrmModule.forFeature([ShopBanner])],
  controllers: [AdminBannerController],
  providers: [AdminBannerService],
})
export class AdminBannerModule {}
