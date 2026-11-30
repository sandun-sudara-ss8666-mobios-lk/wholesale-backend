import { Module } from '@nestjs/common';
import { CategoryService } from './category.service';
import { CategoryController } from './category.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from './entities/category.entity';
import {SubCategory} from "../sub-category/entities/sub-category.entity";
import {SubSubCategory} from "../sub-sub-category/entities/sub-sub-category.entity";
import {Product} from "../product/entities/product.entity";
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';

@Module({
  imports: [TypeOrmModule.forFeature([
      Category,
    Product,
    SubCategory,
    SubSubCategory,
    CategoryBanner])],
  controllers: [CategoryController],
  providers: [CategoryService],
})
export class CategoryModule {}
