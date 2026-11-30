import { WholesaleModule } from '../wholesale/wholesale.module';
import { LegacyStorefrontService } from './legacy-storefront.service';
import { Module } from '@nestjs/common';
import { ProductService } from './product.service';
import { ProductController } from './product.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from './entities/product.entity';
import {Attribute} from "../attribute/entities/attribute.entity";
import {ProductAttributeCombination} from "../product-attribute-combination/entities/product-attribute-combination.entity";
import {AttributeValue} from "../attribute-value/entities/attribute-value.entity";
import {Brand} from "../brand/entities/brand.entity";
import {Category} from "../category/entities/category.entity";
import {ProductImage} from "../product-image/entities/product-image.entity";
import {ProductType} from "../product-type/entities/product-type.entity";
import {SubCategory} from "../sub-category/entities/sub-category.entity";
import {SubSubCategory} from "../sub-sub-category/entities/sub-sub-category.entity";
import {Shop} from "../shop/entities/shop.entity";
import {IsEntityExistConstraint} from "../common/helpers/common.helper";
import {Orders} from "../orders/entities/order.entity";
import {OrderProduct} from "../order-product/entities/order-product.entity";
import {SubSubSubCategory} from "../sub-sub-sub-category/entities/sub-sub-sub-category.entity";
import { VendorModule } from 'src/vendor/vendor.module';
import { ProductSpecification } from 'src/product_specification/entities/product_specification.entity';
import { CartProduct } from 'src/cart/entities/cart-product.entity';
import { WishListProduct } from 'src/wish-list/entities/wish-list-product.entity';
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { SubscriptionPlan } from 'src/subscription-plan/entities/subscription-plan.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';

@Module({
  imports: [WholesaleModule, TypeOrmModule.forFeature([
      Product,
    Attribute,
    AttributeValue,
    Brand,
    Category,
    SubCategory,
    SubSubCategory,
    SubSubSubCategory,
    ProductImage,
    ProductType,
    Shop,
    ProductAttributeCombination,
    ProductSpecification,
    CartProduct,
    WishListProduct,
    BundleProduct,
    BundlePackage,
    SubscriptionPlan,
    BundlePackageVendor]), VendorModule],
  controllers: [ProductController],
  providers: [LegacyStorefrontService, ProductService,IsEntityExistConstraint],
  exports: [ProductService],
})
export class ProductModule {}
