import { APP_INTERCEPTOR } from '@nestjs/core';
import { StorefrontPricingInterceptor } from './storefront-pricing.interceptor';
import { Product } from '../product/entities/product.entity';
import { PricingService } from './pricing.service';
import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ExchangeRateChange,
  ExchangeRateSet,
} from './exchange-rate-set.entity';
import { ExchangeRatesController } from './exchange-rates.controller';
import { ExchangeRatesService } from './exchange-rates.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([ExchangeRateSet, ExchangeRateChange, Product]),
  ],
  controllers: [ExchangeRatesController],
  providers: [
    ExchangeRatesService,
    PricingService,
    { provide: APP_INTERCEPTOR, useClass: StorefrontPricingInterceptor },
  ],
  exports: [ExchangeRatesService, PricingService],
})
export class ExchangeRatesModule {}
