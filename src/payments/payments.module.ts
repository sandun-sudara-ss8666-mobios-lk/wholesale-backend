import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from './entities/payment.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { SubscriptionPlan } from 'src/subscription-plan/entities/subscription-plan.entity';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { VendorModule } from 'src/vendor/vendor.module';
import { Shop } from 'src/shop/entities/shop.entity';
import { User } from 'src/user/entities/user.entity';
import { Orders } from 'src/orders/entities/order.entity';
import { ConfigurationModule } from 'src/configuration/configuration.module';
import { CartModule } from 'src/cart/cart.module';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import { Product } from 'src/product/entities/product.entity';
import { SmsCreditModule } from 'src/sms-credit/sms-credit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Payment,
      Vendor,
      SubscriptionPlan,
      BundlePackage,
      BundlePackageVendor,
      Shop,
      User,
      Orders,
      ProductAttributeCombination,
      Product,
    ]),
    VendorModule,
    ConfigurationModule,
    CartModule,
    SmsCreditModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
