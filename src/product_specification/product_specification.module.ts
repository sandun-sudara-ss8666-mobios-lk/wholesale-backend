import { Module } from '@nestjs/common';
import { ProductSpecificationService } from './product_specification.service';
import { ProductSpecificationController } from './product_specification.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductSpecification } from './entities/product_specification.entity';
import { Product } from 'src/product/entities/product.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ProductSpecification, Product])],
  controllers: [ProductSpecificationController],
  providers: [ProductSpecificationService],
})
export class ProductSpecificationModule {}
