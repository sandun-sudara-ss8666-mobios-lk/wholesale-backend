import { Module } from '@nestjs/common';
import { RefundRequestService } from './refund_request.service';
import { RefundRequestController } from './refund_request.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RefundRequest } from './entities/refund_request.entity';
import { OrderProduct } from 'src/order-product/entities/order-product.entity';
import { Product } from 'src/product/entities/product.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import { MailModule } from 'src/mail/mail.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RefundRequest,
      OrderProduct,
      Product,
      ProductAttributeCombination,
    ]),
    MailModule,
  ],
  controllers: [RefundRequestController],
  providers: [RefundRequestService],
})
export class RefundRequestModule {}
