import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Offer } from './entities/offer.entity';
import { OfferCode } from './entities/offer-code.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Product } from 'src/product/entities/product.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import { Orders } from 'src/orders/entities/order.entity';
import { OfferService } from './offer.service';
import { OfferController } from './offer.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Offer,
      OfferCode,
      Vendor,
      Product,
      ProductAttributeCombination,
      Orders,
    ]),
  ],
  controllers: [OfferController],
  providers: [OfferService],
  exports: [OfferService],
})
export class OfferModule {}
