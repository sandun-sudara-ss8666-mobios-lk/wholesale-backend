import { Module } from '@nestjs/common';
import { ShopBannerService } from './shop-banner.service';
import { ShopBannerController } from './shop-banner.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShopBanner } from './entities/shop-banner.entity';
import { Shop } from 'src/shop/entities/shop.entity';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ShopBanner, Shop, BundlePackage, BundleBanner, BundlePackageVendor])],
  controllers: [ShopBannerController],
  providers: [ShopBannerService],
  exports: [ShopBannerService],
})
export class ShopBannerModule {}
