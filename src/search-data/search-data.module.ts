import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from 'src/category/entities/category.entity';
import { Product } from 'src/product/entities/product.entity';
import { SearchDataController } from './search-data.controller';
import { SearchDataService } from './search-data.service';
import { CategoryTreeController } from './category-tree.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Category, Product])],
  controllers: [SearchDataController, CategoryTreeController],
  providers: [SearchDataService],
})
export class SearchDataModule {}
