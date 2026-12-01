import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  WholesaleOperator,
  WholesaleCatalogEntry,
  WholesaleListing,
  WholesaleVariant,
  WholesaleVariantPrice,
  WholesaleEvent,
  WholesaleNotification,
} from './entities/wholesale.entity';
import { WholesaleController } from './wholesale.controller';
import { WholesaleCatalogService } from './wholesale-catalog.service';
import { CentralController } from './central.controller';
import { CentralService } from './central.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WholesaleOperator,
      WholesaleCatalogEntry,
      WholesaleListing,
      WholesaleVariant,
      WholesaleVariantPrice,
      WholesaleEvent,
      WholesaleNotification,
    ]),
  ],
  controllers: [WholesaleController, CentralController],
  providers: [WholesaleCatalogService, CentralService],
  exports: [WholesaleCatalogService],
})
export class WholesaleModule {}
