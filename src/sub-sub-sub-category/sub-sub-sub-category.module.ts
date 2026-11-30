import { Module } from '@nestjs/common';
import { SubSubSubCategoryService } from './sub-sub-sub-category.service';
import { SubSubSubCategoryController } from './sub-sub-sub-category.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubSubSubCategory } from './entities/sub-sub-sub-category.entity';
import { SubSubCategory } from 'src/sub-sub-category/entities/sub-sub-category.entity';
import { SubCategory } from 'src/sub-category/entities/sub-category.entity';
import { Category } from 'src/category/entities/category.entity';
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Category,
      SubCategory,
      SubSubCategory,
      SubSubSubCategory,
      CategoryBanner,
    ]),
  ],
  controllers: [SubSubSubCategoryController],
  providers: [SubSubSubCategoryService],
})
export class SubSubSubCategoryModule {}
