/* eslint-disable prettier/prettier */
import { Module } from '@nestjs/common';
import { ServiceProviderService } from './service-provider.service';
import { ServiceProviderController } from './service-provider.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServiceProvider } from './entities/service-provider.entity';
import { VendorModule } from 'src/vendor/vendor.module';
import { SubscriptionPlanModule } from 'src/subscription-plan/subscription-plan.module';
import { BundlePackageModule } from 'src/bundle-package/bundle-package.module';
import { SubscriptionPlan } from 'src/subscription-plan/entities/subscription-plan.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { ProductModule } from 'src/product/product.module';

@Module({
  imports: [TypeOrmModule.forFeature([ServiceProvider, SubscriptionPlan, Vendor]), VendorModule, SubscriptionPlanModule,BundlePackageModule, ProductModule],
  controllers: [ServiceProviderController],
  providers: [ServiceProviderService],
  exports: [ServiceProviderService],
})
export class ServiceProviderModule {}
