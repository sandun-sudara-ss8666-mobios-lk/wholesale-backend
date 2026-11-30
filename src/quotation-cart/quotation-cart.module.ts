import { Module } from '@nestjs/common';
import { QuotationCartService } from './quotation-cart.service';
import { QuotationCartController } from './quotation-cart.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuotationCart } from './entities/quotation-cart.entity';
import { QuotationItem } from './entities/quotation-item.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import { User } from 'src/user/entities/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([QuotationCart, QuotationItem, ProductAttributeCombination, User])],
  controllers: [QuotationCartController],
  providers: [QuotationCartService],
  exports: [QuotationCartService],
})
export class QuotationCartModule {}
