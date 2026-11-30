import { Module } from '@nestjs/common';
import { ProductHistoryService } from './product-history.service';
import { ProductHistoryController } from './product-history.controller';
import { ProductHistory } from './entities/product-history.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductAttributeCombinationHistory } from './entities/product-attribute-combination-history.entity';
import { AttributeValueHistory } from './entities/attribute-value-history.entity';
import { ProductSpecificationHistory } from './entities/product_specification_history.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProductHistory,
      ProductAttributeCombinationHistory,
      AttributeValueHistory,
      ProductSpecificationHistory,
    ]),
  ],
  controllers: [ProductHistoryController],
  providers: [ProductHistoryService],
  exports: [ProductHistoryService],
})
export class ProductHistoryModule {}
