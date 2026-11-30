import { Module } from '@nestjs/common';
import { VendorReportService } from './vendor-report.service';
import { VendorReportController } from './vendor-report.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Orders } from 'src/orders/entities/order.entity';
import { Product } from 'src/product/entities/product.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Orders, Product])],
  controllers: [VendorReportController],
  providers: [VendorReportService],
})
export class VendorReportModule {}
