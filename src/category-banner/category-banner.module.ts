import { Module } from '@nestjs/common';
import { CategoryBannerService } from './category-banner.service';
import { CategoryBannerController } from './category-banner.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoryBanner } from './entities/category-banner.entity';
import { Category } from 'src/category/entities/category.entity';
import { SubCategory } from 'src/sub-category/entities/sub-category.entity';
import { SubSubCategory } from 'src/sub-sub-category/entities/sub-sub-category.entity';
import { SubSubSubCategory } from 'src/sub-sub-sub-category/entities/sub-sub-sub-category.entity';

@Module({
  imports: [TypeOrmModule.forFeature([CategoryBanner, Category, SubCategory, SubSubCategory, SubSubSubCategory])],
  controllers: [CategoryBannerController],
  providers: [CategoryBannerService],
})
export class CategoryBannerModule {}
