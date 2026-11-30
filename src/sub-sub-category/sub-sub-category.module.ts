import { Module } from '@nestjs/common';
import { SubSubCategoryService } from './sub-sub-category.service';
import { SubSubCategoryController } from './sub-sub-category.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from 'src/category/entities/category.entity';
import { SubCategory } from 'src/sub-category/entities/sub-category.entity';
import { SubSubCategory } from './entities/sub-sub-category.entity';
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Category, SubCategory, SubSubCategory, CategoryBanner])],
  controllers: [SubSubCategoryController],
  providers: [SubSubCategoryService],
})
export class SubSubCategoryModule {}
