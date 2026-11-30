import { Module } from '@nestjs/common';
import { BundlePackageService } from './bundle-package.service';
import { BundlePackageController } from './bundle-package.controller';
import { BundlePackage } from './entities/bundle-package.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';

@Module({
  imports: [TypeOrmModule.forFeature([BundlePackage, Vendor, BundleBanner, BundleProduct, BundlePackageVendor])],
  controllers: [BundlePackageController],
  providers: [BundlePackageService],
  exports: [BundlePackageService],
})
export class BundlePackageModule {}
