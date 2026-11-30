import { Module } from '@nestjs/common';
import { WholesaleController } from './wholesale.controller';
import { WholesaleCatalogService } from './wholesale-catalog.service';
import { CentralController } from './central.controller';
import { CentralService } from './central.service';

@Module({
  controllers: [WholesaleController, CentralController],
  providers: [WholesaleCatalogService, CentralService],
  exports: [WholesaleCatalogService],
})
export class WholesaleModule {}
