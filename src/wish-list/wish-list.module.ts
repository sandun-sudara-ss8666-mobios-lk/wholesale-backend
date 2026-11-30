import { Module } from '@nestjs/common';
import { WishListService } from './wish-list.service';
import { WishListController } from './wish-list.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WishList } from './entities/wish-list.entity';
import { WishListProduct } from './entities/wish-list-product.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';

@Module({
  imports: [TypeOrmModule.forFeature([WishList, WishListProduct, ProductAttributeCombination])],
  controllers: [WishListController],
  providers: [WishListService],
})
export class WishListModule {}
