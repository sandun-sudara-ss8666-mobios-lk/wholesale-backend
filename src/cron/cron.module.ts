import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { CronController } from './cron.controller';
import { CronService } from './cron.service';
import { Product } from 'src/product/entities/product.entity';
import { VendorModule } from 'src/vendor/vendor.module';
import { MailModule } from 'src/mail/mail.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Vendor,
      BundleProduct,
      BundlePackageVendor,
      BundleBanner,
      Product,
    ]),
    VendorModule,
    MailModule,
  ],
  controllers: [CronController],
  providers: [CronService],
})
export class CronModule {}
