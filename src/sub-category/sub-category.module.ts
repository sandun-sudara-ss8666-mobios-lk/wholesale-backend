import { Module } from '@nestjs/common';
import { TypeOrmModule } from "@nestjs/typeorm";
import { Category } from "../category/entities/category.entity";
import { SubSubCategory } from "../sub-sub-category/entities/sub-sub-category.entity";
import { SubCategory } from "./entities/sub-category.entity";
import { SubCategoryController } from './sub-category.controller';
import { SubCategoryService } from './sub-category.service';
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Category, SubCategory, SubSubCategory, CategoryBanner])],
  controllers: [SubCategoryController],
  providers: [SubCategoryService],
})
export class SubCategoryModule {}
