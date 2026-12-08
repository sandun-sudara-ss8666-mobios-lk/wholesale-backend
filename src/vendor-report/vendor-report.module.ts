import {CatalogueController} from '../catalogue-reports/catalogue.controller';
import {CatalogueService} from '../catalogue-reports/catalogue.service';
import {ReportSupport} from '../catalogue-reports/support.service';
import {ReportEvent,CatalogCost} from '../catalogue-reports/report.entity';
import { Module } from '@nestjs/common';
import { VendorReportService } from './vendor-report.service';
import { VendorReportController } from './vendor-report.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Orders } from 'src/orders/entities/order.entity';
import { Product } from 'src/product/entities/product.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Orders, Product,ReportEvent,CatalogCost])],
  controllers: [VendorReportController,CatalogueController],
  providers: [VendorReportService,CatalogueService,ReportSupport],
})
export class VendorReportModule {}
