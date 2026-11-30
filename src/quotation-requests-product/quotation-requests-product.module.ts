import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuotationRequestsProduct } from './entities/quotation-requests-product.entity';
import { QuotationRequestsProductController } from './quotation-requests-product.controller';
import { QuotationRequestsProductService } from './quotation-requests-product.service';

@Module({
  imports: [TypeOrmModule.forFeature([QuotationRequestsProduct])],
  controllers: [QuotationRequestsProductController],
  providers: [QuotationRequestsProductService],
})
export class QuotationRequestsProductModule {}
