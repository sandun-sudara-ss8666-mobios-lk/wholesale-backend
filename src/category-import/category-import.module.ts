import { Module } from '@nestjs/common';
import { CategoryImportService } from './category-import.service';
import { CategoryImportController } from './category-import.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from 'src/category/entities/category.entity';
import { SubCategory } from 'src/sub-category/entities/sub-category.entity';
import { SubSubCategory } from 'src/sub-sub-category/entities/sub-sub-category.entity';
import { SubSubSubCategory } from 'src/sub-sub-sub-category/entities/sub-sub-sub-category.entity';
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
  controllers: [CategoryImportController],
  providers: [CategoryImportService],
})
export class CategoryImportModule {}
