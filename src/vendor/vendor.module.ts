import { Module } from '@nestjs/common';
import { ShopCertificateService } from './shop-certificate.service';
import { VendorService } from './vendor.service';
import { VendorController } from './vendor.controller';
import { Vendor } from './entities/vendor.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Shop } from 'src/shop/entities/shop.entity';
import { ShopService } from 'src/shop/shop.service';
import { ShopModule } from 'src/shop/shop.module';
import { ShopBannerService } from 'src/shop-banner/shop-banner.service';
import { ShopBanner } from 'src/shop-banner/entities/shop-banner.entity';
import { VendorBankDetails } from './entities/vendor-bank-details.entity';
import { Category } from 'src/category/entities/category.entity';
import {SubscriptionPlan} from "../subscription-plan/entities/subscription-plan.entity";
import {BundlePackageVendor} from "../bundle-package-vendor/entities/bundle-package-vendor.entity";
import { MailModule } from 'src/mail/mail.module';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';
import { VendorReviewModule } from 'src/vendor-review/vendor-review.module';
import { SubVendor } from 'src/sub_vendors/entities/sub_vendor.entity';
import { SubAdmin } from 'src/sub_admin/entities/sub_admin.entity';
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';
import { Product } from 'src/product/entities/product.entity';
import { ShopDeliveryDistrict } from 'src/shop-delivery-districts/entities/shop-delivery-district.entity';
import { TemplatePage } from 'src/template-page/entities/template-page.entity';
import { Template } from 'src/template/entities/template.entity';
import { VendorManagementController } from './vendor-management.controller';
import { VendorManagementService } from './vendor-management.service';

@Module({
  imports: [TypeOrmModule.forFeature([SubscriptionPlan, BundlePackageVendor, BundlePackage, Vendor, Shop, VendorBankDetails,Category, ShopBanner, BundleBanner, SubVendor, SubAdmin, BundleProduct, Product, ShopDeliveryDistrict, TemplatePage, Template]), ShopModule, MailModule, VendorReviewModule],
  controllers: [VendorController, VendorManagementController],
  providers: [ShopCertificateService, VendorService, VendorManagementService, ShopService, ShopBannerService],
  exports: [VendorService],
})
export class VendorModule {}
