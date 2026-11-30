import { Module } from '@nestjs/common';
import { SubscriptionPlanService } from './subscription-plan.service';
import { SubscriptionPlanController } from './subscription-plan.controller';
import { SubscriptionPlan } from './entities/subscription-plan.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import {BundlePackageVendor} from "../bundle-package-vendor/entities/bundle-package-vendor.entity";
import { SubscriptionFeature } from './entities/subscription-feature.entity';
import { SubscriptionPlanFeature } from './entities/subscription-plan-feature.entity';
import { SubscriptionSyncModule } from '../subscription-sync/subscription-sync.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SubscriptionPlan,
      Vendor,
      BundlePackageVendor,
      SubscriptionFeature,
      SubscriptionPlanFeature,
    ]),
    SubscriptionSyncModule,
  ],
  controllers: [SubscriptionPlanController],
  providers: [SubscriptionPlanService],
  exports: [SubscriptionPlanService],
})
export class SubscriptionPlanModule {}
