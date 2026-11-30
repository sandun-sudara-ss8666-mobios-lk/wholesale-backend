import { Module } from '@nestjs/common';
import { BundlePackageVendorService } from './bundle-package-vendor.service';
import { BundlePackageVendorController } from './bundle-package-vendor.controller';
import {TypeOrmModule} from "@nestjs/typeorm";
import {SubscriptionPlan} from "../subscription-plan/entities/subscription-plan.entity";
import {BundlePackageVendor} from "./entities/bundle-package-vendor.entity";
import {Vendor} from "../vendor/entities/vendor.entity";
import {Shop} from "../shop/entities/shop.entity";
import {ShopBanner} from "../shop-banner/entities/shop-banner.entity";
import {ShopModule} from "../shop/shop.module";
import {BundlePackage} from "../bundle-package/entities/bundle-package.entity";

@Module({
  imports: [TypeOrmModule.forFeature([BundlePackage])],
  controllers: [BundlePackageVendorController],
  providers: [BundlePackageVendorService],
})
export class BundlePackageVendorModule {}
