import { Module } from '@nestjs/common';
import { ProductAttributeCombinationService } from './product-attribute-combination.service';
import { ProductAttributeCombinationController } from './product-attribute-combination.controller';

@Module({
  controllers: [ProductAttributeCombinationController],
  providers: [ProductAttributeCombinationService],
})
export class ProductAttributeCombinationModule {}
