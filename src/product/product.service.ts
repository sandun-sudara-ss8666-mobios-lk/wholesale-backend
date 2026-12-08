import { ExchangeRatesService } from '../exchange-rates/exchange-rates.service';
import { currency } from '../exchange-rates/money';
/* eslint-disable prettier/prettier */
/* eslint-disable prefer-const */
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { Product } from './entities/product.entity';
import { InjectRepository } from '@nestjs/typeorm';
import {Column, In, Repository} from 'typeorm';
import {ProductAttributeCombination} from "../product-attribute-combination/entities/product-attribute-combination.entity";
import {Attribute} from "../attribute/entities/attribute.entity";
import {AttributeValue} from "../attribute-value/entities/attribute-value.entity";
import {Brand} from "../brand/entities/brand.entity";
import {Category} from "../category/entities/category.entity";
import {SubCategory} from "../sub-category/entities/sub-category.entity";
import {SubSubCategory} from "../sub-sub-category/entities/sub-sub-category.entity";
import {Shop} from "../shop/entities/shop.entity";
import {ProductImage} from "../product-image/entities/product-image.entity";
import {ProductType} from "../product-type/entities/product-type.entity";
import {ProductDto} from "./dto/product.dto";
import {validateParams} from "../common/helpers/validator.helper";
import {SubSubSubCategory} from "../sub-sub-sub-category/entities/sub-sub-sub-category.entity";
import {plainToInstance} from "class-transformer";
import {applyAudit, ExcelExportHelper, paginate, paginateForProducts} from "../common/helpers/common.helper";
import { VendorService } from 'src/vendor/vendor.service';
import { ProductSpecification } from 'src/product_specification/entities/product_specification.entity';
import { CartProduct } from 'src/cart/entities/cart-product.entity';
import { WishListProduct } from 'src/wish-list/entities/wish-list-product.entity';
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { SubscriptionPlan } from 'src/subscription-plan/entities/subscription-plan.entity';
import { BOOLEAN_TYPE, IS_APPROVED_METHOD, VENDOR_SUBSCRIPTION_STATUS } from 'src/utils/types';
import * as moment from 'moment';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { randomUUID } from 'crypto';

const publishedStoreListing = `product.catalog_product_id IS NOT NULL
  AND product.status = 1 AND product.is_deleted = 0
  AND product.is_approved = 'APPROVED'
  AND shop.is_deleted = 0 AND vendor.is_deleted = 0 AND vendor.status = 'ACTIVE'`;

@Injectable()
export class ProductService {
  constructor(private readonly exchangeRates: ExchangeRatesService,
      @InjectRepository(Product)
      private productRepository: Repository<Product>,
      @InjectRepository(Attribute)
      private attributeRepository: Repository<Attribute>,
      @InjectRepository(ProductAttributeCombination)
      private productAttributeCombinationRepository: Repository<ProductAttributeCombination>,
      @InjectRepository(AttributeValue)
      private attributeValueRepository: Repository<AttributeValue>,
      @InjectRepository(Brand)
      private brandRepository: Repository<Brand>,
      @InjectRepository(Category)
      private categoryRepository: Repository<Category>,
      @InjectRepository(SubCategory)
      private subCategoryRepository: Repository<SubCategory>,
      @InjectRepository(SubSubCategory)
    private subSubCategoryRepository: Repository<SubSubCategory>,
      @InjectRepository(SubSubCategory)
      private subSubSubCategoryRepository: Repository<SubSubSubCategory>,
      @InjectRepository(Shop)
      private shopRepository: Repository<Shop>,
      @InjectRepository(ProductImage)
      private productImageRepository: Repository<ProductImage>,
      @InjectRepository(ProductType)
      private productTypeRepository: Repository<ProductType>,
      @InjectRepository(ProductSpecification)
      private productSpecificationRepository: Repository<ProductSpecification>,
      @InjectRepository(CartProduct)
      private cartProductRepository: Repository<CartProduct>,
      @InjectRepository(WishListProduct)
      private wishListProductRepository: Repository<WishListProduct>,
      @InjectRepository(BundleProduct)
      private bundleProductRepository: Repository<BundleProduct>,
      @InjectRepository(BundlePackage)
      private bundlePackageRepository: Repository<BundlePackage>,
      @InjectRepository(SubscriptionPlan)
      private subscriptionPlanRepository: Repository<SubscriptionPlan>,
      @InjectRepository(BundlePackageVendor)
      private bundlePackageVendorRepository: Repository<BundlePackageVendor>,
      private readonly vendorService: VendorService,
  ) {}

  async createProduct(createProductDto: CreateProductDto, user: any): Promise<Product> {
    let product = new Product();

    const baseSlug = createProductDto.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
        .replace(/\s+/g, '-')         // Replace spaces with hyphens
        .replace(/-+/g, '-');         // Remove consecutive hyphens
    const uniqueIdentifier = Date.now(); // Current timestamp in milliseconds

    let vendor = null;
    let shop = null;

    if(createProductDto.is_admin !== 'Y') {
      // Fetch Vendor
      shop = await this.shopRepository.findOne({
        where: { id: createProductDto.shop_id },
        relations: ['vendor', 'vendor.subscriptionPlan'],
      });
      vendor = shop?.vendor;

      if (!vendor || vendor.is_deleted || vendor.status !== 'ACTIVE') {
        throw new BadRequestException('Vendor is either deleted or inactive.');
      }

      if (
        vendor.is_subscription_expired === BOOLEAN_TYPE.Y ||
        (vendor.subscription_status &&
          vendor.subscription_status !== VENDOR_SUBSCRIPTION_STATUS.ACTIVE)
      ) {
        throw new BadRequestException('Vendor subscription is not active.');
      }
      

      if (!vendor.subscriptionPlan) {
        throw new NotFoundException('Vendor does not have an active subscription plan.');
      }

      if (vendor.billing_date) {
        const expiryDate = moment(vendor.billing_date)
          .add(vendor.subscriptionPlan.subscription_days, 'days')
          .add(vendor.subscriptionPlan.grace_period_days, 'days');
        const today = moment();
  
        if (today.isAfter(expiryDate)) {
          throw new BadRequestException('Your subscription has expired. Please renew to create new products.');
        }
      }
  

      // New Product Count Validation**
      if (createProductDto.is_new_product === 'Y') {
        const newProductCount = await this.productRepository
          .createQueryBuilder('product')
          .where('product.shopId = :shopId', { shopId: shop.id })
          .andWhere('product.is_new_product = :isNewProduct', { isNewProduct: "Y" })
          .andWhere('product.is_deleted = false')
          .getCount();

        console.log(`Current New Product Count: ${newProductCount}`);
        console.log(`Allowed New Product Count: ${vendor.subscriptionPlan.new_product_count}`);

        if (newProductCount >= vendor.subscriptionPlan.new_product_count) {
          throw new BadRequestException('New product limit exceeded for your subscription plan.');
        }
      }

      // Featured Product Count Validation
      if (createProductDto.is_featured === 'Y') {
        const featuredProductCount = await this.productRepository
          .createQueryBuilder('product')
          .where('product.shopId = :shopId', { shopId: shop.id })
          .andWhere('product.is_featured = :is_featured', { is_featured: "Y" })
          .andWhere('product.is_deleted = false')
          .getCount();

        console.log(`Current Featured Product Count: ${featuredProductCount}`);
        console.log(`Allowed Featured Product Count: ${vendor.subscriptionPlan.feature_product_count}`);

        if (featuredProductCount >= vendor.subscriptionPlan.feature_product_count) {
          throw new BadRequestException('Featured product limit exceeded for your subscription plan.');
        }
      }

      // Check bundle logic
      if (createProductDto.vendor_bundle_id) {
        const bundleVendor = await this.bundlePackageVendorRepository.findOne({
          where: { id: createProductDto.vendor_bundle_id },
          relations: ['bundlePackage'],
        });
      
        if (!bundleVendor) {
          throw new NotFoundException('Invalid vendor bundle ID.');
        }
      
        if (bundleVendor.isExpired) {
          throw new BadRequestException('The selected bundle has expired.');
        }
      
        const bundle = bundleVendor.bundlePackage;
      
        // Count current products in this vendor's bundle
        const bundleProductCount = await this.bundleProductRepository.count({
          where: {
            bundle_package_vendor: { id: bundleVendor.id },
            is_expired: BOOLEAN_TYPE.N,
          },
        });
      
        console.log('Bundle Product Count:', bundleProductCount);
        console.log('Product Count:', bundle.product_count);
      
        const productType = await this.productTypeRepository.findOne({ where: { id: createProductDto.product_type_id } });
        const isService = productType?.name === 'Service';

        const allowedBundleCount = isService
          ? bundle.service_count
          : bundle.product_count;

        if (bundleProductCount >= allowedBundleCount) {
          throw new BadRequestException(`Bundle ${isService ? 'service' : 'product'} limit exceeded.`);
        }
      } else {
        // Count vendor's products NOT in a bundle
        const vendorProductCount = await this.productRepository.createQueryBuilder("product")
          .leftJoin("product.bundleProducts", "bundleProduct")
          .where("product.shopId = :shopId", { shopId: shop.id })
          .andWhere("product.is_deleted = false")
          .andWhere("bundleProduct.id IS NULL")
          .getCount();
      
        console.log('Subscription Plan count:', vendor.subscriptionPlan.product_count);
        console.log('Vendor Product Count:', vendorProductCount);
      
        const productType = await this.productTypeRepository.findOne({ where: { id: createProductDto.product_type_id } });
        const isService = productType?.name === 'Service';

        const allowedCount = isService
          ? vendor.subscriptionPlan.service_count
          : vendor.subscriptionPlan.product_count;

        if (vendorProductCount >= allowedCount) {
          throw new BadRequestException(`Subscription ${isService ? 'service' : 'product'} limit exceeded.`);
        }
      }
    }

    // check vendor is_trusted or not
    // if (createProductDto.is_admin === 'Y' || (vendor && vendor.is_trusted === 'Y')) {
    //   product.is_approved = IS_APPROVED_METHOD.APPROVED;
    // } else {
    //   product.is_approved = IS_APPROVED_METHOD.PENDING;
    // }

    product.is_approved = IS_APPROVED_METHOD.APPROVED;

    product.name = createProductDto.name;
    product.description = createProductDto.description;
    product.denied_note = '';
    product.slug = `${baseSlug}-${uniqueIdentifier}`;
    product.unit = createProductDto.unit;
    product.free_shipping = createProductDto.free_shipping;
    product.thumbnail = createProductDto.thumbnail;
    product.is_featured = createProductDto.is_featured;
    product.video_provider = createProductDto.video_provider;
    product.is_shipping_available = createProductDto.is_shipping_available;
    product.is_pickup_available = createProductDto.is_pickup_available;
    product.is_processing_fee = createProductDto.is_processing_fee ?? false;
    product.processing_fee = createProductDto.processing_fee ?? 0;
    product.video_url = createProductDto.video_url;
    product.purchase_price = 0; //todo
    product.display_message = '';
    product.sku = createProductDto.sku;
    if (createProductDto.price_currency !== undefined) product.price_currency = createProductDto.price_currency ? currency(createProductDto.price_currency) : null;
    product.unit_price = createProductDto.unit_price;
    product.order_count = 0;
    product.shipping_days = createProductDto.shipping_days ?? 0;
    product.short_description = createProductDto.short_description;
    product.refundable = createProductDto.refundable;
    product.tax = createProductDto.tax;
    product.tax_type = createProductDto.tax_type;
    product.discount_type = createProductDto.discount_type;
    product.is_buy_enabled = createProductDto.is_buy_enabled;
    product.is_quotation_enabled = createProductDto.is_quotation_enabled;
    product.is_show_stock = createProductDto.is_show_stock;
    product.tax_model = createProductDto.tax_model;
    product.badge_label = createProductDto.badge_label;
    product.is_new_product = createProductDto.is_new_product;
    product.is_stock_clearance = createProductDto.is_stock_clearance;
    if(!createProductDto.discount){
      product.discount = 0;
    }else{
      product.discount = createProductDto.discount || 0;
    }

    product.current_stock = createProductDto.qty ?? 0;
    product.view_count = 0;
    product.minimum_order_qty = createProductDto.minimum_order_qty ?? 0;
    product.status = 0;
    product.meta_title = createProductDto.meta_title;
    product.meta_description = createProductDto.meta_description;
    product.meta_image = createProductDto.meta_image;
    product.shipping_cost = createProductDto.shipping_cost ?? 0;
    product.is_multiply_qty = createProductDto.multiply_qty;
    product.is_deleted = false;
    product.brand = createProductDto.brand_id
      ? await this.brandRepository.findOneBy({ id: createProductDto.brand_id })
      : null;
    product.category = await this.categoryRepository.findOne({where: {id:createProductDto.category_id}});
    product.sub_category = await this.subCategoryRepository.findOne({where: {id:createProductDto.sub_category_id}});
    product.sub_sub_category = await this.subSubCategoryRepository.findOne({where: {id:createProductDto.sub_sub_category_id}});
    product.sub_sub_sub_category = await this.subSubSubCategoryRepository.findOne({where: {id:createProductDto.sub_sub_sub_category_id}});
    if (createProductDto.is_admin !== 'Y') {
      product.shop = await this.shopRepository.findOne({ where: { id: createProductDto.shop_id } });
    }
    product.product_type = await this.productTypeRepository.findOne({where: {id:createProductDto.product_type_id}});

    if (Array.isArray(createProductDto.search_tag)) {
      product.search_tag = createProductDto.search_tag.join(',');
    } else {
      product.search_tag = '';
    }
    applyAudit(product, user, true);

    // Save the product itself
    product = await this.productRepository.save(product);


    //Save image
    const images: ProductImage[] = [];
    for (const image of createProductDto.product_images) {
      const productImage = new ProductImage();
      productImage.name=image;
      productImage.product=product;
      images.push(productImage);
    }
    await this.productImageRepository.save(images);


    // Save attribute values for the product
    const attributeValues: AttributeValue[] = [];
    for (const attribute of createProductDto.attributeValues) {
      const attributeEntity = await this.attributeRepository.findOneBy({id:attribute.attributeId});
      for (const value of attribute.values) {
        const attributeValue = new AttributeValue();
        attributeValue.product = product;
        attributeValue.attribute = attributeEntity;
        attributeValue.value = value;
        attributeValues.push(attributeValue);
      }
    }

    // Save the attribute values to the database
    await this.attributeValueRepository.save(attributeValues);

    // Save product combinations (variations) with price and stock

    let isCombinationAvailable = false;
    let curStock = 0;
    const combinations: ProductAttributeCombination[] = [];
    for (const combination of createProductDto.combinations) {
      const productCombination = new ProductAttributeCombination();
      productCombination.product = product;
      productCombination.variation = combination.variation;
      productCombination.price = combination.price;
      productCombination.stock = combination.stock;
      productCombination.is_deleted = 'N';
      productCombination.sku = combination.sku;
      productCombination.image = combination.image;
      combinations.push(productCombination);
      isCombinationAvailable = true;
      curStock+= combination.stock;
    }
    if(isCombinationAvailable){
      product.current_stock =curStock;
      await this.productRepository.save(product);
    }

    // Save the combinations to the database
    await this.productAttributeCombinationRepository.save(combinations);

    if (product.brand) {
      await this.brandRepository.increment({ id: product.brand.id }, 'total_products', 1);
    }

    if(createProductDto.shop_id){
      const shop = await this.shopRepository.findOne({
        where: { id: createProductDto.shop_id },
        relations: ['vendor'],
      });

      await this.vendorService.updateVendorProductCount(shop.vendor?.id, true);

    }

    // Save product specifications
  if (
    createProductDto.specifications &&
    createProductDto.specifications.length > 0
  ) {
    const specifications: ProductSpecification[] =
      createProductDto.specifications.map((spec) => {
        const productSpec = new ProductSpecification();
        productSpec.name = spec.name;
        productSpec.value = spec.value;
        productSpec.product = product;
        return productSpec;
      });

    await this.productSpecificationRepository.save(specifications);
  }

  // If bundle exists, add product to bundle_products table
  if (createProductDto.is_admin !== 'Y' && createProductDto.vendor_bundle_id) {
    const bundleVendor = await this.bundlePackageVendorRepository.findOne({
      where: { id: createProductDto.vendor_bundle_id },
    });
  
    if (bundleVendor) {
      const bundleProduct = new BundleProduct();
      bundleProduct.product = product;
      bundleProduct.bundle_package_vendor = bundleVendor;
      await this.bundleProductRepository.save(bundleProduct);
    }
  }

    return product;
  }

  async findAll(): Promise<any> {
    return this.productRepository.find({
      relations: ['combination', 'attributeValue', 'attributeValue.attribute'],
    });
  }

  // async listProduct(product:ProductDto): Promise<any> {
  //   const isDeleted = false;
  //   const is_featured = 'Y';
  //   const is_stock_clearance = 'Y';
  //   const vendor_status = 'ACTIVE';
  //   const isDeletedChar = 'N';
  //   const { user_id,is_admin,startPrice,endPrice,sort_by,is_free_delivery,is_shipping_available,is_pickup_available,category_id,status,type,vendor_id,sub_category_id,sub_sub_category_id,sub_sub_sub_category_id,shop_id, name, brand_id, sub_admin_id, product_id, product_type, district: district, page, limit } = product;

  //   validateParams(product,['limit','page'])

  //   const query = this.productRepository.createQueryBuilder('product');
  //   query.leftJoinAndSelect('product.shop', 'shop');
  //   query.leftJoin('shop.delivery_districts', 'shopDeliveryDistrict');
  //   query.leftJoin('shopDeliveryDistrict.district', 'district');
  //   query.leftJoin('shop.vendor', 'vendor');
  //   query.addSelect('vendor.is_verified');
  //   query.leftJoinAndSelect('product.product_type', 'product_type');
  //   query.leftJoinAndSelect('product.brand', 'brand');
  //   query.leftJoinAndSelect('product.combination', 'combination','combination.is_deleted = :isDeletedChar', { isDeletedChar:isDeletedChar });
  //   query.leftJoinAndSelect('product.bundleProducts', 'bundleProduct');
  //   query.leftJoin('bundleProduct.bundle_package_vendor', 'bundleVendor');
  //   query.leftJoin('bundleVendor.bundlePackage', 'bundlePkg');
  //   console.log(query.getSql());
  //   // query.leftJoin('product.wishlistProducts', 'wishlistProducts');
  //   // query.leftJoin('wishlistProducts.wish_list', 'wish_list');
  //   // query.leftJoin('wish_list.user', 'user');
  //   // query.andWhere('combination.is_deleted = :isDeletedChar', { isDeletedChar });

  //   // if(user_id){
  //   //   query.andWhere('user.id = :user_id', { user_id });
  //   // }
  //   if (user_id) {
  //     query.addSelect(
  //       `CASE 
  //           WHEN EXISTS (
  //             SELECT 1 
  //             FROM wish_lists wl 
  //             JOIN wish_list_products wp ON wp.wish_list_id = wl.id 
  //             WHERE wl.user_id = :user_id AND wp.product_id = product.id
  //           ) THEN 1 
  //           ELSE 0 
  //       END`,
  //       'isWishList'
  //     );
  //     query.setParameter('user_id', user_id);
  //   } else {
  //     query.addSelect('0', 'isWishList');
  //   }

  //   if (type === 'RECYCLE_BIN' && vendor_id) {
  //     query.andWhere('bundlePkg.bundle_package_name = :recycleName', { recycleName: 'Recycle Bin' });
  //     query.andWhere('vendor.id = :vendor_id', { vendor_id });
  //   } else {
  //     // Exclude recycle bin products in normal product listing
  //     query.andWhere('(bundlePkg.bundle_package_name IS NULL OR bundlePkg.bundle_package_name != :recycleName)', { recycleName: 'Recycle Bin' });
  //     query.andWhere('(bundlePkg.is_hidden IS NULL OR bundlePkg.is_hidden != :isHidden)', { isHidden: 'Y' });
  //   }

  //   // if user id came return not 0 stock count products
  //   // if (user_id) {
  //   //   query.andWhere('product.current_stock > :stock', { stock: 0 });
  //   // }

  //   if(type=='FEATURED_PRODUCT'){
  //     query.andWhere('product.is_featured = :is_featured', { is_featured });
  //   }

  //   if (type === 'RECOMMENDED_PRODUCTS' && user_id) {

  //     const recommendedProducts = await this.getRecommendedProducts(user_id, limit);
  //     const productIds = recommendedProducts.map((p) => p.id);
      
  //     query.andWhere('product.id IN (:...productIds)', { productIds });

  //   }

  //   if (type === 'JUST_FOR_YOU') {
  //     if (vendor_id && product_id) {
  //       // Vendor-specific suggestions excluding current product
  //       query.andWhere('vendor.id = :vendor_id', { vendor_id });
  //       query.andWhere('product.id != :product_id', { product_id });
  //     } else if (!vendor_id && product_id) {
  //       // Get category of the given product first
  //       const existingProduct = await this.productRepository.findOne({
  //         where: { id: product_id },
  //         relations: ['category'],
  //       });

  //       if (existingProduct?.category?.id) {
  //         query.andWhere('product.category = :category_id', {
  //           category_id: existingProduct.category.id,
  //         });
  //         query.andWhere('product.id != :product_id', { product_id });
  //       } else {
  //         // fallback to random
  //         query.orderBy('RAND()');
  //       }
  //     } else if (vendor_id && !product_id) {
  //       query.andWhere('vendor.id = :vendor_id', { vendor_id });
  //     } else {
  //       query.orderBy('RAND()');
  //     }
  //   }

  //   if(type === 'STOCK_CLEARANCE') {
  //     query.andWhere('product.is_stock_clearance = :is_stock_clearance', { is_stock_clearance });
  //   }

  //   // query.andWhere('product.current_stock > :stock', { stock: 0 });

  //   if(is_free_delivery==true){
  //     query.andWhere('product.shipping_cost = 0 AND product.is_shipping_available = true');
  //   }

  //   if (is_shipping_available) {
  //     query.andWhere('product.is_shipping_available = :is_shipping_available', { is_shipping_available });
  //   }

  //   if (is_pickup_available) {
  //     query.andWhere('product.is_pickup_available = :is_pickup_available', { is_pickup_available });
  //   }

  //   if (startPrice && endPrice) {
  //     query.andWhere(
  //       `(CASE 
  //           WHEN product.discount_type = :flatType THEN (product.unit_price - product.discount)
  //           WHEN product.discount_type = :percentType THEN (product.unit_price - (product.unit_price * product.discount / 100))
  //           ELSE product.unit_price
  //         END) BETWEEN :startPrice AND :endPrice`,
  //       {
  //         flatType: 'FLAT',
  //         percentType: 'PERCENT',
  //         startPrice,
  //         endPrice,
  //       }
  //     );
  //   }

  //   if (product.is_approved) {
  //     query.andWhere('product.is_approved = :is_approved', { is_approved: product.is_approved });
  //   }

  //   // Filter by category_id
  //   if (category_id) {
  //     query.andWhere('product.category = :category_id', { category_id });
  //   }

  //   // if (user_id) {
  //   //   query.andWhere('user.id = :user_id', { user_id });
  //   // }

  //   if (vendor_id) {
  //     query.andWhere('vendor.id = :vendor_id', { vendor_id });
  //   }else{
  //     if(is_admin=='Y'){
  //     }else {
  //       query.andWhere('vendor.status = :vendor_status', { vendor_status });
  //     }
  //   }

  //   if (sub_admin_id) {
  //     query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
  //   }

  //   if (sub_category_id) {
  //     query.andWhere('product.sub_category = :sub_category_id', { sub_category_id });
  //   }
  //   if (sub_sub_category_id) {
  //     query.andWhere('product.sub_sub_category = :sub_sub_category_id', { sub_sub_category_id });
  //   }
  //   if (sub_sub_sub_category_id) {
  //     query.andWhere('product.sub_sub_sub_category = :sub_sub_sub_category_id', { sub_sub_sub_category_id });
  //   }

  //   // Filter by name (partial match)
  //   if (name) {
  //     query.andWhere(
  //       '(product.name LIKE :search OR product.search_tag LIKE :search)',
  //       { search: `%${name}%` }
  //     );
  //   }

  //   // Filter by brand_id
  //   if (brand_id) {
  //     query.andWhere('product.brand = :brand_id', { brand_id });
  //   }
  //   if (!(type === 'RECYCLE_BIN' && vendor_id)) {
  //     query.andWhere('product.is_deleted = :isDeleted', { isDeleted });
  //   }
  //   //
  //   if(status){
  //     if(status=='ALL'||status=='ACTIVE'||status=='INACTIVE'){
  //       if(status=='ACTIVE'){
  //         query.andWhere('product.status = :status', { status:1 });
  //       }
  //       if(status=='INACTIVE'){
  //         query.andWhere('product.status = :status', { status:0 });
  //       }
  //     }
  //   }else{
  //     query.andWhere('product.status = :status', { status:1 });
  //   }

  //   if(sort_by=='POPULAR'){
  //     query.orderBy('product.view_count', 'DESC');
  //   }
  //   if (sort_by === 'HIGH_RATED') {
  //     query.orderBy('product.average_rating', 'DESC');
  //   }
  //   if(sort_by=='OLDEST'){
  //     query.orderBy('product.created_datetime', 'ASC');
  //   }
  //   if(sort_by=='LATEST'){
  //     query.orderBy('product.created_datetime', 'DESC');
  //   }

  //   if (sort_by == null) {
  //     if (type == 'NEW_ARRIVALS') {
  //       query.addSelect(`
  //         CASE 
  //           WHEN vendor.is_verified = 'Y' AND product.is_new_product = 'Y' THEN 1
  //           WHEN product.is_new_product = 'Y' THEN 2
  //           ELSE 3
  //         END
  //       `, 'sort_order');

  //       query.orderBy('sort_order', 'ASC');
  //       query.addOrderBy('product.created_datetime', 'DESC');
  //     } else {
  //       query.orderBy('product.created_datetime', 'ASC');
  //     }
  //   }

  //   if (product_type) {
  //     const typeName = product_type === 'SERVICE' ? 'Service'
  //                   : product_type === 'PHYSICAL' ? 'Physical'
  //                   : product_type;
  //     query.andWhere('product_type.name = :typeName', { typeName });
  //   }

  //   if (Array.isArray(district) && district.length > 0) {
  //     query.andWhere(
  //       '(district.id IN (:...districtIds) OR district.name = :islandWide)',
  //       { districtIds: district, islandWide: 'Island Wide' }
  //     );
  //   }

  //   // Pagination
  //   return paginateForProducts(query, page, limit);

  // }


        async listProduct(product: ProductDto): Promise<any> {

    const isDeleted = false;
    const is_featured = 'Y';
    const is_stock_clearance = 'Y';
    const vendor_status = 'ACTIVE';
    const isDeletedChar = 'N';

    const {
      user_id,
      is_admin,
      startPrice,
      endPrice,
      sort_by,
      is_free_delivery,
      is_shipping_available,
      is_pickup_available,
      is_processing_fee,
      category_id,
      status,
      type,
      vendor_id,
      sub_category_id,
      sub_sub_category_id,
      sub_sub_sub_category_id,
      shop_id,
      name,
      brand_id,
      sub_admin_id,
      product_id,
      product_type,
      storefront,
      district,
      page,
      limit
    } = product;

    validateParams(product, ['limit', 'page']);

    // Shuffle seed (stable per day or frontend controlled)
    let shuffleSeedValue: string | null = null;
    // const shuffleSeed =
    //   (product as any).shuffle_seed ?? moment().utc().format('YYYYMMDD');
    // shuffleSeedValue = shuffleSeed;
    const baseSeed =
      (product as any).shuffle_seed ?? moment().utc().format('YYYYMMDD');

    const shuffleSeed = `${baseSeed}_${type || 'ALL'}_${vendor_id || 'NO_VENDOR'}`;

    shuffleSeedValue = shuffleSeed;

    const query = this.productRepository.createQueryBuilder('product');

    query.leftJoinAndSelect('product.shop', 'shop');
    query.leftJoin('shop.delivery_districts', 'shopDeliveryDistrict');
    query.leftJoin('shopDeliveryDistrict.district', 'district');
    query.leftJoin('shop.vendor', 'vendor');
    query.addSelect('vendor.is_verified');
    query.leftJoinAndSelect('product.product_type', 'product_type');
    query.leftJoinAndSelect('product.brand', 'brand');
    query.leftJoinAndSelect(
      'product.combination',
      'combination',
      'combination.is_deleted = :isDeletedChar',
      { isDeletedChar }
    );
    query.leftJoinAndSelect('product.bundleProducts', 'bundleProduct');
    query.leftJoin('bundleProduct.bundle_package_vendor', 'bundleVendor');
    query.leftJoin('bundleVendor.bundlePackage', 'bundlePkg');

    // ------------------ Wishlist ------------------
    if (user_id) {
      query.addSelect(
        `CASE 
          WHEN EXISTS (
            SELECT 1 
            FROM wish_lists wl 
            JOIN wish_list_products wp ON wp.wish_list_id = wl.id 
            WHERE wl.user_id = :user_id AND wp.product_id = product.id
          ) THEN 1 ELSE 0 END`,
        'isWishList'
      );
      query.setParameter('user_id', user_id);
    } else {
      query.addSelect('0', 'isWishList');
    }

    // ------------------ Recycle bin ------------------
    if (type === 'RECYCLE_BIN' && vendor_id) {
      query.andWhere('bundlePkg.bundle_package_name = :recycleName', {
        recycleName: 'Recycle Bin',
      });
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    } else {
      query.andWhere(
        '(bundlePkg.bundle_package_name IS NULL OR bundlePkg.bundle_package_name != :recycleName)',
        { recycleName: 'Recycle Bin' }
      );
      query.andWhere(
        '(bundlePkg.is_hidden IS NULL OR bundlePkg.is_hidden != :isHidden)',
        { isHidden: 'Y' }
      );
    }

    // ------------------ Filters ------------------
    if (category_id) {
      query.andWhere('product.category = :category_id', { category_id });
    }

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    } else if (is_admin !== 'Y') {
      query.andWhere('vendor.status = :vendor_status', { vendor_status });
    }

    if (shop_id) query.andWhere('shop.id = :shop_id', { shop_id });

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
    }

    if (sub_category_id) {
      query.andWhere('product.sub_category = :sub_category_id', { sub_category_id });
    }

    if (sub_sub_category_id) {
      query.andWhere('product.sub_sub_category = :sub_sub_category_id', {
        sub_sub_category_id,
      });
    }

    if (sub_sub_sub_category_id) {
      query.andWhere(
        'product.sub_sub_sub_category = :sub_sub_sub_category_id',
        { sub_sub_sub_category_id }
      );
    }

    if (name) {
      query.andWhere(
        '(product.name LIKE :search OR product.search_tag LIKE :search)',
        { search: `%${name}%` }
      );
    }

    if (brand_id) {
      query.andWhere('product.brand = :brand_id', { brand_id });
    }

    // ------------------ Status ------------------
    if (storefront) {
      query.andWhere(publishedStoreListing);
    } else {
      if (!(type === 'RECYCLE_BIN' && vendor_id)) {
        query.andWhere('product.is_deleted = :isDeleted', { isDeleted });
      }
      if (!status || status === 'ACTIVE') query.andWhere('product.status = 1');
      if (status === 'INACTIVE') query.andWhere('product.status = 0');
    }

    // ------------------ Price ------------------
    if (startPrice !== undefined && endPrice !== undefined && startPrice !== null && endPrice !== null) {
      const savedRates = await this.exchangeRates.snapshot();
      const rateCases = Object.entries(savedRates.rates).map(([code], index) => {
        query.setParameter(`fxCode${index}`, code);
        query.setParameter(`fxRate${index}`, savedRates.rates[code]);
        return `WHEN :fxCode${index} THEN :fxRate${index}`;
      }).join(' ');
      const targetCurrency = "COALESCE(shop.display_currency, 'LKR')";
      const sourceCurrency = `COALESCE(product.price_currency, ${targetCurrency})`;
      const conversion = is_admin === 'Y' ? '1' : `(CASE WHEN ${sourceCurrency} = ${targetCurrency} THEN 1 ELSE (CASE ${sourceCurrency} ${rateCases} ELSE NULL END) / (CASE ${targetCurrency} ${rateCases} ELSE NULL END) END)`;
      query.andWhere(
        `(CASE 
          WHEN product.discount_type = :flatType THEN (product.unit_price - product.discount)
          WHEN product.discount_type = :percentType THEN (product.unit_price - (product.unit_price * product.discount / 100))
          ELSE product.unit_price
        END) * ${conversion} BETWEEN :startPrice AND :endPrice`,
        {
          flatType: 'FLAT',
          percentType: 'PERCENT',
          startPrice,
          endPrice,
        }
      );
    }

    // ------------------ Delivery ------------------
    if (is_free_delivery === true) {
      query.andWhere(
        'product.shipping_cost = 0 AND product.is_shipping_available = true'
      );
    }

    if (is_shipping_available) {
      query.andWhere('product.is_shipping_available = :is_shipping_available', {
        is_shipping_available,
      });
    }

    if (is_pickup_available) {
      query.andWhere('product.is_pickup_available = :is_pickup_available', {
        is_pickup_available,
      });
    }

    if (is_processing_fee !== undefined) {
      query.andWhere('product.is_processing_fee = :is_processing_fee', {
        is_processing_fee,
      });
    }

    // ------------------ Product Type ------------------
    if (product_type) {
      const typeName =
        product_type === 'SERVICE' ? 'Service' :
        product_type === 'PHYSICAL' ? 'Physical' :
        product_type;

      query.andWhere('product_type.name = :typeName', { typeName });
    }

    // ------------------ District ------------------
    if (Array.isArray(district) && district.length > 0) {
      query.andWhere(
        '(district.id IN (:...districtIds) OR district.name = :islandWide)',
        { districtIds: district, islandWide: 'Island Wide' }
      );
    }

    // =========================================================
    // SHUFFLE FUNCTION
    const applyShuffle = () => {
      query.addSelect(`
        CASE 
          WHEN vendor.is_verified = 'Y' AND product.is_featured = 'Y' THEN 1
          WHEN product.is_featured = 'Y' THEN 2
          WHEN vendor.is_verified = 'Y' THEN 3
          ELSE 4
        END
      `, 'sort_order');

      query.addSelect(
        `CRC32(CONCAT(:shuffleSeed, product.id))`,
        'shuffle_order'
      );

      query.setParameter('shuffleSeed', shuffleSeed);

      query.orderBy('sort_order', 'ASC')
          .addOrderBy('shuffle_order', 'ASC');
    };

    // =========================================================
    // SORT FUNCTION
    const applySort = (sort_by: string) => {
      if (sort_by === 'POPULAR') {
        query.orderBy('product.view_count', 'DESC');
      } else if (sort_by === 'HIGH_RATED') {
        query.orderBy('product.average_rating', 'DESC');
      } else if (sort_by === 'OLDEST') {
        query.orderBy('product.created_datetime', 'ASC');
      } else if (sort_by === 'LATEST') {
        query.orderBy('product.created_datetime', 'DESC').addOrderBy('product.id', 'DESC');
      } else {
        query.orderBy('product.created_datetime', 'ASC');
      }
    };

    // =========================================================
    // TYPE LOGIC (FINAL CLEAN)

    if (type === 'JUST_FOR_YOU') {
      if (vendor_id && product_id) {
        query.andWhere('vendor.id = :vendor_id', { vendor_id });
        query.andWhere('product.id != :product_id', { product_id });
      }

      // if (!sort_by) applyShuffle();
      // else applySort(sort_by);
      if (sort_by === 'POPULAR' || sort_by === 'HIGH_RATED' || sort_by === 'OLDEST') {
        applySort(sort_by);
      } else {
        applyShuffle();
      }
    }

    else if (type === 'FEATURED_PRODUCT') {
      query.andWhere('product.is_featured = :is_featured', { is_featured });

      // if (!sort_by) applyShuffle();
      // else applySort(sort_by);

      if (sort_by === 'POPULAR' || sort_by === 'HIGH_RATED' || sort_by === 'OLDEST') {
        applySort(sort_by);
      } else {
        applyShuffle();
      }
    }

    else if (type === 'STOCK_CLEARANCE') {
      query.andWhere('product.is_stock_clearance = :is_stock_clearance', {
        is_stock_clearance,
      });

      // if (!sort_by) applyShuffle();
      // else applySort(sort_by);

      if (sort_by === 'POPULAR' || sort_by === 'HIGH_RATED' || sort_by === 'OLDEST') {
        applySort(sort_by);
      } else {
        applyShuffle();
      }
    }

    else if (type === 'NEW_ARRIVALS') {
      if (sort_by === 'LATEST' || sort_by === 'POPULAR' || sort_by === 'HIGH_RATED' || sort_by === 'OLDEST') {
        applySort(sort_by);
      } else if (storefront) {
        applySort('LATEST');
      } else {
        applyShuffle();
      }
    }

    else {
      if (!sort_by) {
        query.orderBy('product.created_datetime', 'ASC');
      } else {
        applySort(sort_by);
      }
    }

    // =========================================================
    return paginateForProducts(query, page, limit, shuffleSeedValue);
  }

  //only just for you
  //   async listProduct(product: ProductDto): Promise<any> {

  //   const isDeleted = false;
  //   const is_featured = 'Y';
  //   const is_stock_clearance = 'Y';
  //   const vendor_status = 'ACTIVE';
  //   const isDeletedChar = 'N';

  //   const {
  //     user_id,
  //     is_admin,
  //     startPrice,
  //     endPrice,
  //     sort_by,
  //     is_free_delivery,
  //     is_shipping_available,
  //     is_pickup_available,
  //     category_id,
  //     status,
  //     type,
  //     vendor_id,
  //     sub_category_id,
  //     sub_sub_category_id,
  //     sub_sub_sub_category_id,
  //     shop_id,
  //     name,
  //     brand_id,
  //     sub_admin_id,
  //     product_id,
  //     product_type,
  //     district,
  //     page,
  //     limit
  //   } = product;

  //   validateParams(product, ['limit', 'page']);

  //   //Stable daily shuffle seed (per user)
  //   const todaySeed = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  //   const shuffleSeed = user_id ? user_id + todaySeed : todaySeed;

  //   const query = this.productRepository.createQueryBuilder('product');

  //   query.leftJoinAndSelect('product.shop', 'shop');
  //   query.leftJoin('shop.delivery_districts', 'shopDeliveryDistrict');
  //   query.leftJoin('shopDeliveryDistrict.district', 'district');
  //   query.leftJoin('shop.vendor', 'vendor');
  //   query.addSelect('vendor.is_verified');
  //   query.leftJoinAndSelect('product.product_type', 'product_type');
  //   query.leftJoinAndSelect('product.brand', 'brand');
  //   query.leftJoinAndSelect(
  //     'product.combination',
  //     'combination',
  //     'combination.is_deleted = :isDeletedChar',
  //     { isDeletedChar }
  //   );
  //   query.leftJoinAndSelect('product.bundleProducts', 'bundleProduct');
  //   query.leftJoin('bundleProduct.bundle_package_vendor', 'bundleVendor');
  //   query.leftJoin('bundleVendor.bundlePackage', 'bundlePkg');

  //   // ------------------ Wishlist flag ------------------
  //   if (user_id) {
  //     query.addSelect(
  //       `CASE 
  //         WHEN EXISTS (
  //           SELECT 1 
  //           FROM wish_lists wl 
  //           JOIN wish_list_products wp ON wp.wish_list_id = wl.id 
  //           WHERE wl.user_id = :user_id AND wp.product_id = product.id
  //         ) THEN 1 ELSE 0 END`,
  //       'isWishList'
  //     );
  //     query.setParameter('user_id', user_id);
  //   } else {
  //     query.addSelect('0', 'isWishList');
  //   }

  //   // ------------------ Recycle bin logic ------------------
  //   if (type === 'RECYCLE_BIN' && vendor_id) {
  //     query.andWhere('bundlePkg.bundle_package_name = :recycleName', {
  //       recycleName: 'Recycle Bin',
  //     });
  //     query.andWhere('vendor.id = :vendor_id', { vendor_id });
  //   } else {
  //     query.andWhere(
  //       '(bundlePkg.bundle_package_name IS NULL OR bundlePkg.bundle_package_name != :recycleName)',
  //       { recycleName: 'Recycle Bin' }
  //     );
  //     query.andWhere(
  //       '(bundlePkg.is_hidden IS NULL OR bundlePkg.is_hidden != :isHidden)',
  //       { isHidden: 'Y' }
  //     );
  //   }

  //   if (type === 'FEATURED_PRODUCT') {
  //     query.andWhere('product.is_featured = :is_featured', { is_featured });
  //   }

  //   // ------------------ Recommended ------------------
  //   if (type === 'RECOMMENDED_PRODUCTS' && user_id) {
  //     const recommendedProducts = await this.getRecommendedProducts(user_id, limit);
  //     const productIds = recommendedProducts.map(p => p.id);
  //     if (productIds.length) {
  //       query.andWhere('product.id IN (:...productIds)', { productIds });
  //     }
  //   }

  //   // ------------------ JUST_FOR_YOU + SHUFFLE ------------------
  //   if (type === 'JUST_FOR_YOU') {

  //     if (vendor_id && product_id) {
  //       query.andWhere('vendor.id = :vendor_id', { vendor_id });
  //       query.andWhere('product.id != :product_id', { product_id });

  //     } else if (!vendor_id && product_id) {

  //       const existingProduct = await this.productRepository.findOne({
  //         where: { id: product_id },
  //         relations: ['category'],
  //       });

  //       if (existingProduct?.category?.id) {
  //         query.andWhere('product.category = :category_id', {
  //           category_id: existingProduct.category.id,
  //         });
  //         query.andWhere('product.id != :product_id', { product_id });
  //       }

  //     } else if (vendor_id && !product_id) {
  //       query.andWhere('vendor.id = :vendor_id', { vendor_id });
  //     }

  //     //shuffle
  //     query.addSelect(
  //       `CRC32(CONCAT(product.id, '-', :seed))`,
  //       'shuffle_rank'
  //     );

  //     query.setParameter('seed', shuffleSeed);
  //     query.orderBy('shuffle_rank', 'ASC');
  //   }

  //   // ------------------ Stock clearance ------------------
  //   if (type === 'STOCK_CLEARANCE') {
  //     query.andWhere('product.is_stock_clearance = :is_stock_clearance', {
  //       is_stock_clearance,
  //     });
  //   }

  //   // ------------------ Delivery filters ------------------
  //   if (is_free_delivery === true) {
  //     query.andWhere(
  //       'product.shipping_cost = 0 AND product.is_shipping_available = true'
  //     );
  //   }

  //   if (is_shipping_available) {
  //     query.andWhere('product.is_shipping_available = :is_shipping_available', {
  //       is_shipping_available,
  //     });
  //   }

  //   if (is_pickup_available) {
  //     query.andWhere('product.is_pickup_available = :is_pickup_available', {
  //       is_pickup_available,
  //     });
  //   }

  //   // ------------------ Price filter ------------------
  //   if (startPrice && endPrice) {
  //     query.andWhere(
  //       `(CASE 
  //         WHEN product.discount_type = :flatType THEN (product.unit_price - product.discount)
  //         WHEN product.discount_type = :percentType THEN (product.unit_price - (product.unit_price * product.discount / 100))
  //         ELSE product.unit_price
  //       END) BETWEEN :startPrice AND :endPrice`,
  //       {
  //         flatType: 'FLAT',
  //         percentType: 'PERCENT',
  //         startPrice,
  //         endPrice,
  //       }
  //     );
  //   }

  //   // ------------------ Approval ------------------
  //   if (product.is_approved) {
  //     query.andWhere('product.is_approved = :is_approved', {
  //       is_approved: product.is_approved,
  //     });
  //   }

  //   // ------------------ Category filters ------------------
  //   if (category_id) {
  //     query.andWhere('product.category = :category_id', { category_id });
  //   }

  //   if (vendor_id) {
  //     query.andWhere('vendor.id = :vendor_id', { vendor_id });
  //   } else if (is_admin !== 'Y') {
  //     query.andWhere('vendor.status = :vendor_status', { vendor_status });
  //   }

  //   if (sub_admin_id) {
  //     query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
  //   }

  //   if (sub_category_id) {
  //     query.andWhere('product.sub_category = :sub_category_id', { sub_category_id });
  //   }

  //   if (sub_sub_category_id) {
  //     query.andWhere('product.sub_sub_category = :sub_sub_category_id', {
  //       sub_sub_category_id,
  //     });
  //   }

  //   if (sub_sub_sub_category_id) {
  //     query.andWhere(
  //       'product.sub_sub_sub_category = :sub_sub_sub_category_id',
  //       { sub_sub_sub_category_id }
  //     );
  //   }

  //   // ------------------ Search ------------------
  //   if (name) {
  //     query.andWhere(
  //       '(product.name LIKE :search OR product.search_tag LIKE :search)',
  //       { search: `%${name}%` }
  //     );
  //   }

  //   if (brand_id) {
  //     query.andWhere('product.brand = :brand_id', { brand_id });
  //   }

  //   if (!(type === 'RECYCLE_BIN' && vendor_id)) {
  //     query.andWhere('product.is_deleted = :isDeleted', { isDeleted });
  //   }

  //   // ------------------ Status ------------------
  //   if (status) {
  //     if (status === 'ACTIVE') query.andWhere('product.status = 1');
  //     if (status === 'INACTIVE') query.andWhere('product.status = 0');
  //   } else {
  //     query.andWhere('product.status = 1');
  //   }

  //   // ------------------ Product Type ------------------
  //   if (product_type) {
  //     const typeName =
  //       product_type === 'SERVICE' ? 'Service' :
  //       product_type === 'PHYSICAL' ? 'Physical' :
  //       product_type;

  //     query.andWhere('product_type.name = :typeName', { typeName });
  //   }

  //   // ------------------ District ------------------
  //   if (Array.isArray(district) && district.length > 0) {
  //     query.andWhere(
  //       '(district.id IN (:...districtIds) OR district.name = :islandWide)',
  //       { districtIds: district, islandWide: 'Island Wide' }
  //     );
  //   }

  //   // ------------------ Sorting ------------------
  //   if (type !== 'JUST_FOR_YOU') {

  //     if (sort_by === 'POPULAR') {
  //       query.orderBy('product.view_count', 'DESC');
  //     }

  //     if (sort_by === 'HIGH_RATED') {
  //       query.orderBy('product.average_rating', 'DESC');
  //     }

  //     if (sort_by === 'OLDEST') {
  //       query.orderBy('product.created_datetime', 'ASC');
  //     }

  //     if (sort_by === 'LATEST') {
  //       query.orderBy('product.created_datetime', 'DESC');
  //     }

  //     if (!sort_by) {
  //       if (type === 'NEW_ARRIVALS') {
  //         query.addSelect(`
  //           CASE 
  //             WHEN vendor.is_verified = 'Y' AND product.is_new_product = 'Y' THEN 1
  //             WHEN product.is_new_product = 'Y' THEN 2
  //             ELSE 3
  //           END
  //         `, 'sort_order');

  //         query.orderBy('sort_order', 'ASC');
  //         query.addOrderBy('product.created_datetime', 'DESC');
  //       } else {
  //         query.orderBy('product.created_datetime', 'ASC');
  //       }
  //     }
  //   }

  //   // ------------------ Pagination ------------------
  //   return paginateForProducts(query, page, limit);
  // }
  //only just for you


  async getRecommendedProducts(user_id: number, limit: number): Promise<Product[]> {
    const isDeleted = false;
    const productStatus = 1;
    const vendorStatus = 'ACTIVE';
  
    const cartCategories = await this.cartProductRepository
      .createQueryBuilder('cart_product')
      .leftJoin('cart_product.cart', 'cart')
      .leftJoin('cart_product.product', 'product')
      .select('DISTINCT product.category AS categoryId')
      .where('cart.user_id = :user_id', { user_id })
      .getRawMany();
  
    const wishlistCategories = await this.wishListProductRepository
      .createQueryBuilder('wishlist_product')
      .leftJoin('wishlist_product.wish_list', 'wish_list')
      .leftJoin('wishlist_product.product', 'product')
      .select('DISTINCT product.category AS categoryId')
      .where('wish_list.user_id = :user_id', { user_id })
      .getRawMany();
  
    const allCategoryIds = [
      ...new Set([
        ...cartCategories.map((c) => c.categoryId),
        ...wishlistCategories.map((w) => w.categoryId),
      ]),
    ];
  
    const recommendedQuery = this.productRepository.createQueryBuilder('product')
      .leftJoinAndSelect('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor') // Make sure vendor is joined
      .leftJoinAndSelect('product.product_type', 'product_type')
      .leftJoinAndSelect('product.brand', 'brand')
      .where('product.is_deleted = :isDeleted', { isDeleted })
      .andWhere('product.status = :status', { status: productStatus })
      .andWhere('product.is_approved = :isApproved', { isApproved: 'APPROVED' })
      .andWhere('vendor.status = :vendorStatus', { vendorStatus })
      .leftJoin('product.bundleProducts', 'bundleProduct')
      .leftJoin('bundleProduct.bundle_package_vendor', 'bundleVendor')
      .leftJoin('bundleVendor.bundlePackage', 'bundlePkg')
      .andWhere('(bundlePkg.bundle_package_name IS NULL OR bundlePkg.bundle_package_name != :recycleName)', { recycleName: 'Recycle Bin' })
      .andWhere('(bundlePkg.is_hidden IS NULL OR bundlePkg.is_hidden != :isHidden)', { isHidden: 'Y' })
  
    if (allCategoryIds.length > 0) {
      recommendedQuery.andWhere('product.category IN (:...categoryIds)', { categoryIds: allCategoryIds });
    }
  
    recommendedQuery.limit(limit);
  
    const recommended = await recommendedQuery.getMany();
    console.log('Recommended Products Count:', recommended.length);
  
    // If not enough, fill with random products
    if (recommended.length < limit) {
      const remaining = limit - recommended.length;
      const excludedIds = recommended.map((p) => p.id);
  
      const randomQuery = this.productRepository.createQueryBuilder('product')
        .leftJoinAndSelect('product.shop', 'shop')
        .leftJoin('shop.vendor', 'vendor') // join vendor for filtering
        .leftJoinAndSelect('product.product_type', 'product_type')
        .leftJoinAndSelect('product.brand', 'brand')
        .where('product.is_deleted = :isDeleted', { isDeleted })
        .andWhere('product.status = :status', { status: productStatus })
        .andWhere('product.is_approved = :isApproved', { isApproved: 'APPROVED' })
        .andWhere('vendor.status = :vendorStatus', { vendorStatus });
  
      if (excludedIds.length) {
        randomQuery.andWhere('product.id NOT IN (:...excludedIds)', { excludedIds });
      }
  
      randomQuery.orderBy('RAND()').limit(remaining);
  
      console.log('Random Fill Needed:', remaining);
  
      const randomFill = await randomQuery.getMany();
  
      console.log('Random Fill Products Count:', randomFill.length);
  
      return [...recommended, ...randomFill];
    }
  
    return recommended;
  }  

  async exportProductsToExcel(product:ProductDto, res: any): Promise<any> {
    const isDeleted = false;
    const is_stock_clearance = 'Y';
    const vendor_status = 'ACTIVE';
    const isDeletedChar = 'N';
    const { is_admin,sort_by,is_free_delivery,is_shipping_available,is_pickup_available,category_id,status,type,vendor_id,sub_category_id,sub_sub_category_id,sub_sub_sub_category_id, name, brand_id, sub_admin_id, product_type, district} = product;

    const query = this.productRepository.createQueryBuilder('product');
    query.leftJoinAndSelect('product.shop', 'shop');
    query.leftJoin('shop.delivery_districts', 'shopDeliveryDistrict');
    query.leftJoin('shopDeliveryDistrict.district', 'district');
    query.leftJoin('shop.vendor', 'vendor');
    query.addSelect('vendor.is_verified');
    query.leftJoinAndSelect('product.product_type', 'product_type');
    query.leftJoinAndSelect('product.brand', 'brand');
    query.leftJoinAndSelect('product.category', 'category');
    query.leftJoinAndSelect('product.sub_category', 'subCategory');
    query.leftJoinAndSelect('product.sub_sub_category', 'subSubCategory');
    query.leftJoinAndSelect('product.sub_sub_sub_category', 'subSubSubCategory');
    query.leftJoinAndSelect('product.combination', 'combination','combination.is_deleted = :isDeletedChar', { isDeletedChar:isDeletedChar });
    query.leftJoinAndSelect('product.bundleProducts', 'bundleProduct');
    query.leftJoin('bundleProduct.bundle_package_vendor', 'bundleVendor');
    query.leftJoin('bundleVendor.bundlePackage', 'bundlePkg');
    console.log(query.getSql());

    if (type === 'RECYCLE_BIN' && vendor_id) {
      query.andWhere('bundlePkg.bundle_package_name = :recycleName', { recycleName: 'Recycle Bin' });
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    } else {
      // Exclude recycle bin products in normal product listing
      query.andWhere('(bundlePkg.bundle_package_name IS NULL OR bundlePkg.bundle_package_name != :recycleName)', { recycleName: 'Recycle Bin' });
      query.andWhere('(bundlePkg.is_hidden IS NULL OR bundlePkg.is_hidden != :isHidden)', { isHidden: 'Y' });
    }

    if(type === 'STOCK_CLEARANCE') {
      query.andWhere('product.is_stock_clearance = :is_stock_clearance', { is_stock_clearance });
    }

    if(is_free_delivery==true){
      query.andWhere('product.shipping_cost = 0 AND product.is_shipping_available = true');
    }

    if (is_shipping_available) {
      query.andWhere('product.is_shipping_available = :is_shipping_available', { is_shipping_available });
    }

    if (is_pickup_available) {
      query.andWhere('product.is_pickup_available = :is_pickup_available', { is_pickup_available });
    }

    if (product.is_approved) {
      query.andWhere('product.is_approved = :is_approved', { is_approved: product.is_approved });
    }

    if (category_id) {
      query.andWhere('product.category = :category_id', { category_id });
    }

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }else{
      if(is_admin=='Y'){
      }else {
        query.andWhere('vendor.status = :vendor_status', { vendor_status });
      }
    }

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
    }

    if (sub_category_id) {
      query.andWhere('product.sub_category = :sub_category_id', { sub_category_id });
    }
    if (sub_sub_category_id) {
      query.andWhere('product.sub_sub_category = :sub_sub_category_id', { sub_sub_category_id });
    }
    if (sub_sub_sub_category_id) {
      query.andWhere('product.sub_sub_sub_category = :sub_sub_sub_category_id', { sub_sub_sub_category_id });
    }

    if (name) {
      query.andWhere(
        '(product.name LIKE :search OR product.search_tag LIKE :search)',
        { search: `%${name}%` }
      );
    }

    if (brand_id) {
      query.andWhere('product.brand = :brand_id', { brand_id });
    }
    if (!(type === 'RECYCLE_BIN' && vendor_id)) {
      query.andWhere('product.is_deleted = :isDeleted', { isDeleted });
    }

    if(status){
      if(status=='ALL'||status=='ACTIVE'||status=='INACTIVE'){
        if(status=='ACTIVE'){
          query.andWhere('product.status = :status', { status:1 });
        }
        if(status=='INACTIVE'){
          query.andWhere('product.status = :status', { status:0 });
        }
      }
    }else{
      query.andWhere('product.status = :status', { status:1 });
    }

    if(sort_by=='POPULAR'){
      query.orderBy('product.view_count', 'DESC');
    }
    if (sort_by === 'HIGH_RATED') {
      query.orderBy('product.average_rating', 'DESC');
    }
    if(sort_by=='OLDEST'){
      query.orderBy('product.created_datetime', 'ASC');
    }
    if(sort_by=='LATEST'){
      query.orderBy('product.created_datetime', 'DESC');
    }

    if(sort_by==null){
      if(type=='NEW_ARRIVALS'){
        query.orderBy('product.is_new_product', 'ASC');
        query.addOrderBy('product.created_datetime', 'DESC');
      }else {
        query.orderBy('product.created_datetime', 'ASC');
      }
    }

    if (product_type) {
      const typeName = product_type === 'SERVICE' ? 'Service'
                    : product_type === 'PHYSICAL' ? 'Physical'
                    : product_type;
      query.andWhere('product_type.name = :typeName', { typeName });
    }

    if (Array.isArray(district) && district.length > 0) {
      query.andWhere(
        '(district.id IN (:...districtIds) OR district.name = :islandWide)',
        { districtIds: district, islandWide: 'Island Wide' }
      );
    }
    query.orderBy('product.created_datetime', 'DESC');
    const products = await query.getMany();

    const headers = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Created Date', key: 'created_datetime', width: 25 },
      { header: 'Product Name', key: 'name', width: 30 },
      { header: 'Product Type', key: 'product_type', width: 20 },
      { header: 'Unit Price', key: 'unit_price', width: 20 },
      { header: 'Active Status', key: 'active_status', width: 20 },
      { header: 'Approve Status', key: 'approve_status', width: 20 },
      { header: 'Quantity', key: 'qty', width: 20 },
      { header: 'Brand', key: 'brand', width: 20 },
      { header: 'Category', key: 'category', width: 20 },
      { header: 'Sub Category', key: 'subCategory', width: 20 },
      { header: 'Sub Sub Category', key: 'subSubCategory', width: 20 },
      { header: 'Sub Sub Sub Category', key: 'subSubSubCategory', width: 20 },
      { header: 'Shop Name', key: 'shop_name', width: 25 },
    ];

    const data = products.map((product) => ({
      id: product.id,
      created_datetime: product.created_datetime
        ? new Date(product.created_datetime).toLocaleDateString('en-GB')
        : '',
      name: product.name,
      product_type: product.product_type?.name ?? '',
      unit_price: product.unit_price,
      qty: product.current_stock,
      active_status: product.status === 1 ? 'Active' : 'Inactive',
      approve_status: product.is_approved ?? '',
      brand: product.brand?.name ?? '',
      category: product.category?.name ?? '',
      subCategory: product.sub_category?.name ?? '',
      subSubCategory: product.sub_sub_category?.name ?? '',
      subSubSubCategory: product.sub_sub_sub_category?.name ?? '',
      shop_name: product.shop?.name ?? '',
    }));

    const fileName = `product_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  async viewProduct(id: string, user_id?: number, storefront = false): Promise<any> {
    if (!id) {
        throw new NotFoundException('Product ID is required');
    }
    const query = this.productRepository
        .createQueryBuilder('product')
        .leftJoinAndSelect('product.brand', 'brand')
        .leftJoinAndSelect('product.product_type', 'product_type')
        .leftJoinAndSelect('product.image', 'image')
        .leftJoinAndSelect('product.category', 'category')
        .leftJoinAndSelect('product.sub_category', 'sub_category')
        .leftJoinAndSelect('product.sub_sub_category', 'sub_sub_category')
        .leftJoinAndSelect('product.sub_sub_sub_category', 'sub_sub_sub_category')
        .leftJoinAndSelect('product.combination', 'combination', 'combination.is_deleted = :isDelete', { isDelete: 'N' })
        .leftJoinAndSelect('product.attributeValue', 'attributeValue')
        .leftJoinAndSelect('attributeValue.attribute', 'attribute')
        .leftJoinAndSelect('product.shop', 'shop')
        .leftJoinAndSelect('shop.vendor', 'vendor')
        .leftJoin('vendor.subscriptionPlan', 'subscriptionPlan')
        .addSelect(['subscriptionPlan.is_store_enabled'])
        .leftJoinAndSelect('product.specifications', 'specifications')
        .leftJoinAndSelect('product.bundleProducts', 'bundleProducts')
        .leftJoinAndSelect('bundleProducts.bundle_package_vendor', 'bundleVendor')
        .leftJoinAndSelect('bundleProducts.bundle', 'bundle')
        .where('product.id = :id', { id });
    if (storefront) {
      query.andWhere(publishedStoreListing);
    } else {
      query.andWhere('(product.catalog_product_id IS NULL OR (product.status = 1 AND product.is_deleted = 0))');
    }
    const product = await query.getOne();

    if (!product) {
        throw new NotFoundException('Product not found');
    }

    // Increase view count
    await this.productRepository.increment({ id: product.id }, 'view_count', 1);
    product.view_count += 1;

    // Check if the product is in the user's wishlist
    let isWishList = false;

    if (user_id) {
        const wishlistProduct = await this.productRepository
            .createQueryBuilder('product')
            .innerJoin('product.wishlistProducts', 'wishlistProducts')
            .innerJoin('wishlistProducts.wish_list', 'wish_list')
            .where('wish_list.user_id = :user_id', { user_id })
            .andWhere('product.id = :id', { id })
            .getOne();

        isWishList = !!wishlistProduct;
    }

    // Convert to DTO and append `isWishList`
    const productInstance = plainToInstance(Product, product);
    const vendor_bundle_id = product.bundleProducts?.[0]?.bundle_package_vendor?.id ?? null;
    return { ...productInstance, vendor_bundle_id, isWishList };
}

  async productStatusUpdate(id: string,status:string): Promise<Product> {

    const product :Product= await this.productRepository.findOne({
      where: {id: id},
      relations: ['combination', 'attributeValue', 'attributeValue.attribute', 'shop.vendor'],
    });
    if (product?.catalog_product_id) {
      throw new BadRequestException('Manage this listing through the wholesale catalog.');
    }
    product.status = status=='ACTIVE'?1:0;
    await this.productRepository.save(product);

    return plainToInstance(Product, product);
  }
  async productApproval(id: string,is_approved:IS_APPROVED_METHOD): Promise<Product> {

    const product :Product= await this.productRepository.findOne({
      where: {id: id},
      relations: ['combination', 'attributeValue', 'attributeValue.attribute', 'shop.vendor'],
    });

    if (!product) {
      throw new NotFoundException('Product not found or already deleted');
    }

    if (product?.catalog_product_id) {
      throw new BadRequestException('Manage this listing through the wholesale catalog.');
    }
    product.is_approved = is_approved;
    await this.productRepository.save(product);

    return plainToInstance(Product, product);
  }

  async deleteProduct(id: string) {

    const product :Product= await this.productRepository.findOne({
      where: {id: id},
      relations: ['shop', 'shop.vendor'],
    });
    if (product?.catalog_product_id) {
      throw new BadRequestException('Manage this listing through the wholesale catalog.');
    }
    if(product.shop.vendor.id){
      await this.vendorService.updateVendorProductCount(
          product.shop.vendor.id,
          false,
      );
    }

    product.is_deleted = true;
    await this.productRepository.save(product);
    return 'success';
  }


  async updateProduct(createProductDto: CreateProductDto, user: any) : Promise<Product> {

    let product :Product= await this.productRepository.findOne({
      where: {id: createProductDto.product_id},
      relations: ['combination', 'attributeValue', 'attributeValue.attribute', 'shop.vendor'],
    });

    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    if (product.catalog_product_id) {
      throw new BadRequestException('Edit this listing through the wholesale catalog.');
    }

    const baseSlug = createProductDto.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
        .replace(/\s+/g, '-')         // Replace spaces with hyphens
        .replace(/-+/g, '-');         // Remove consecutive hyphens
    const uniqueIdentifier = Date.now(); // Current timestamp in milliseconds

    const shop = await this.shopRepository.findOne({
      where: { id: createProductDto.shop_id },
      relations: ['vendor', 'vendor.subscriptionPlan'],
    });
    const vendor = shop?.vendor;

    if (!vendor || vendor.is_deleted || vendor.status !== 'ACTIVE') {
      throw new BadRequestException('Vendor is either deleted or inactive.');
    }

    if (
      vendor.is_subscription_expired === BOOLEAN_TYPE.Y ||
      (vendor.subscription_status &&
        vendor.subscription_status !== VENDOR_SUBSCRIPTION_STATUS.ACTIVE)
    ) {
      throw new BadRequestException('Vendor subscription is not active.');
    }

    if (!vendor.subscriptionPlan) {
        throw new NotFoundException('Vendor does not have an active subscription plan.');
    }

    // **🔹 Handle New Product Count Validation in Update**
    if (createProductDto.is_new_product === 'Y' && product.is_new_product !== 'Y') {
        const newProductCount = await this.productRepository
          .createQueryBuilder('product')
          .where('product.shopId = :shopId', { shopId: shop.id })
          .andWhere('product.is_new_product = :isNewProduct', { isNewProduct: 'Y' })
          .andWhere('product.is_deleted = false')
          .andWhere('product.id != :productId', { productId: product.id }) // Exclude current product
          .getCount();

        console.log(`Current New Product Count: ${newProductCount}`);
        console.log(`Allowed New Product Count: ${vendor.subscriptionPlan.new_product_count}`);

        if (newProductCount >= vendor.subscriptionPlan.new_product_count) {
            throw new BadRequestException('New product limit exceeded for your subscription plan.');
        }
    }

    // Featured Product Validation
    if (createProductDto.is_featured === 'Y' && product.is_featured !== 'Y') {
      const featuredProductCount = await this.productRepository
        .createQueryBuilder('product')
        .where('product.shopId = :shopId', { shopId: shop.id })
        .andWhere('product.is_featured = :is_featured', { is_featured: 'Y' })
        .andWhere('product.is_deleted = false')
        .andWhere('product.id != :productId', { productId: product.id }) // Exclude current product itself
        .getCount();

      console.log(`Current Featured Product Count: ${featuredProductCount}`);
      console.log(`Allowed Featured Product Count: ${vendor.subscriptionPlan.feature_product_count}`);

      if (featuredProductCount >= vendor.subscriptionPlan.feature_product_count) {
        throw new BadRequestException('Featured product limit exceeded for your subscription plan.');
      }
    }

    // Handle vendor_bundle_id validation
    if (createProductDto.vendor_bundle_id) {
      const bundleVendor = await this.bundlePackageVendorRepository.findOne({
        where: { id: createProductDto.vendor_bundle_id },
        relations: ['bundlePackage'],
      });

      if (!bundleVendor) {
        throw new NotFoundException('Invalid vendor bundle ID.');
      }

      if (bundleVendor.isExpired) {
        throw new BadRequestException('The selected bundle has expired.');
      }

      const bundle = bundleVendor.bundlePackage;

      // Count current products in this vendor's bundle excluding current product
      const bundleProductCount = await this.bundleProductRepository
        .createQueryBuilder('bp')
        .leftJoin('bp.product', 'product')
        .where('bp.bundle_package_vendor = :vendorBundleId', { vendorBundleId: bundleVendor.id })
        .andWhere('bp.is_expired = :notExpired', { notExpired: 'N' })
        .andWhere('product.id != :currentProductId', { currentProductId: product.id })
        .getCount();

      const productType = await this.productTypeRepository.findOne({ where: { id: createProductDto.product_type_id } });
      const isService = productType?.name === 'Service';

      const allowedBundleCount = isService
        ? bundle.service_count
        : bundle.product_count;

      if (bundleProductCount >= allowedBundleCount) {
        throw new BadRequestException(`Bundle ${isService ? 'service' : 'product'} limit exceeded.`);
      }
    } else {
      // Validate under normal subscription limit (only if vendor_bundle_id is removed or null)
      const vendorProductCount = await this.productRepository
        .createQueryBuilder('product')
        .leftJoin('product.bundleProducts', 'bundleProduct')
        .where('product.shopId = :shopId', { shopId: shop.id })
        .andWhere('product.is_deleted = false')
        .andWhere('product.id != :currentProductId', { currentProductId: product.id })
        .andWhere('bundleProduct.id IS NULL')
        .getCount();

      const productType = await this.productTypeRepository.findOne({ where: { id: createProductDto.product_type_id } });
      const isService = productType?.name === 'Service';

      const allowedCount = isService
        ? vendor.subscriptionPlan.service_count
        : vendor.subscriptionPlan.product_count;

      if (vendorProductCount >= allowedCount) {
        throw new BadRequestException(`Subscription ${isService ? 'service' : 'product'} limit exceeded.`);
      }
    }

    // if (createProductDto.is_admin === 'Y' || (vendor && vendor.is_trusted === 'Y')) {
    //   product.is_approved = IS_APPROVED_METHOD.APPROVED;
    // } else {
    //   product.is_approved = IS_APPROVED_METHOD.PENDING;
    // }

    product.is_approved = IS_APPROVED_METHOD.APPROVED;
    
    // Recovery from Recycle Bin logic
    if (product.is_deleted) {
      const isInRecycleBin = await this.bundleProductRepository.createQueryBuilder('bp')
        .leftJoin('bp.bundle_package_vendor', 'bundleVendor')
        .leftJoin('bundleVendor.bundlePackage', 'bundlePackage')
        .where('bp.product = :productId', { productId: product.id })
        .andWhere('bundlePackage.bundle_package_name = :recycleName', { recycleName: 'Recycle Bin' })
        .getOne();

      const newBundle = createProductDto.vendor_bundle_id
        ? await this.bundlePackageVendorRepository.findOne({
            where: { id: createProductDto.vendor_bundle_id },
            relations: ['bundlePackage'],
          })
        : null;

      const isMovingOutOfRecycle = !newBundle || (newBundle && newBundle.bundlePackage.bundle_package_name !== 'Recycle Bin');

      if (isInRecycleBin && isMovingOutOfRecycle) {
        // Remove Recycle Bin bundle entry
        await this.bundleProductRepository.delete({ product: { id: product.id } });

        // Set product as active
        product.is_deleted = false;

        if (product.shop?.vendor?.id) {
          await this.vendorService.updateVendorProductCount(product.shop.vendor.id, true);
        }
      }
    }

    product.id = createProductDto.product_id;
    product.name = createProductDto.name;
    product.description = createProductDto.description;
    product.denied_note = '';
    product.slug = `${baseSlug}-${uniqueIdentifier}`;
    product.unit = createProductDto.unit;
    product.free_shipping = createProductDto.free_shipping;
    product.thumbnail = createProductDto.thumbnail;
    product.is_featured = createProductDto.is_featured;
    product.video_provider = createProductDto.video_provider;
    product.is_shipping_available = createProductDto.is_shipping_available;
    product.is_pickup_available = createProductDto.is_pickup_available;
    product.is_processing_fee = createProductDto.is_processing_fee ?? product.is_processing_fee ?? false;
    product.processing_fee = createProductDto.processing_fee ?? product.processing_fee ?? 0;
    product.video_url = createProductDto.video_url;
    product.purchase_price = 0; //todo
    product.display_message = '';
    product.sku = createProductDto.sku;
    if (createProductDto.price_currency !== undefined) product.price_currency = createProductDto.price_currency ? currency(createProductDto.price_currency) : null;
    product.unit_price = createProductDto.unit_price;
    product.order_count = 0;
    product.shipping_days = createProductDto.shipping_days ?? 0;
    product.short_description = createProductDto.short_description;
    product.refundable = createProductDto.refundable;
    product.tax = createProductDto.tax;
    product.tax_type = createProductDto.tax_type;
    product.discount_type = createProductDto.discount_type;
    product.is_buy_enabled = createProductDto.is_buy_enabled;
    product.is_quotation_enabled = createProductDto.is_quotation_enabled;
    product.is_show_stock = createProductDto.is_show_stock;
    product.tax_model = createProductDto.tax_model;
    product.badge_label = createProductDto.badge_label;
    product.is_new_product = createProductDto.is_new_product;
    product.is_stock_clearance = createProductDto.is_stock_clearance;
    if(!createProductDto.discount){
      product.discount = 0;
    }else{
      product.discount = createProductDto.discount || 0;
    }

    product.current_stock = createProductDto.qty ?? 0;
    product.view_count = 0;
    product.minimum_order_qty = createProductDto.minimum_order_qty ?? 0;
    product.status = 1;
    product.meta_title = createProductDto.meta_title;
    product.meta_description = createProductDto.meta_description;
    product.meta_image = createProductDto.meta_image;
    product.shipping_cost = createProductDto.shipping_cost ?? 0;
    product.is_multiply_qty = createProductDto.multiply_qty;
    product.is_deleted = false;
    product.brand = createProductDto.brand_id
        ? await this.brandRepository.findOneBy({ id: createProductDto.brand_id })
        : null;
    product.category = await this.categoryRepository.findOne({where: {id:createProductDto.category_id}});
    product.sub_category = await this.subCategoryRepository.findOne({where: {id:createProductDto.sub_category_id}});
    product.sub_sub_category = await this.subSubCategoryRepository.findOne({where: {id:createProductDto.sub_sub_category_id}});
    product.sub_sub_sub_category = await this.subSubSubCategoryRepository.findOne({where: {id:createProductDto.sub_sub_sub_category_id}});
    product.shop = await this.shopRepository.findOne({where: {id:createProductDto.shop_id}});
    product.product_type = await this.productTypeRepository.findOne({where: {id:createProductDto.product_type_id}});

    if (Array.isArray(createProductDto.search_tag)) {
      product.search_tag = createProductDto.search_tag.join(',');
    } else {
      product.search_tag = '';
    }

    applyAudit(product, user, false);

    // Save the product itself
    product = await this.productRepository.save(product);


    //Save image

    await this.productImageRepository.delete({product:product});
    const images: ProductImage[] = [];
    for (const image of createProductDto.product_images) {
      const productImage = new ProductImage();
      productImage.name=image;
      productImage.product=product;
      images.push(productImage);
    }
    await this.productImageRepository.save(images);


    // Save attribute values for the product

    await this.attributeValueRepository.delete({product:product});

    const attributeValues: AttributeValue[] = [];
    for (const attribute of createProductDto.attributeValues) {
      const attributeEntity = await this.attributeRepository.findOneBy({id:attribute.attributeId});

      for (const value of attribute.values) {
        let attributeValue = new AttributeValue();
          attributeValue.product = product;
          attributeValue.attribute = attributeEntity;
          attributeValue.value = value;
          attributeValues.push(attributeValue);
      }
    }

    // Save the attribute values to the database
    await this.attributeValueRepository.save(attributeValues);

    // Fetch all existing combinations for the product
    let existingCombinations = await this.productAttributeCombinationRepository.find({
      where: { product: { id: createProductDto.product_id } }
    });

    // Track combinations that should remain active
    const updatedCombinations: ProductAttributeCombination[] = [];
    const newCombinations: ProductAttributeCombination[] = [];

    for (const combination of createProductDto.combinations) {
      let existingCombination = existingCombinations.find(
          (ec) => ec.variation === combination.variation
      );

      if (existingCombination) {
          // Update existing combination
          existingCombination.price = combination.price;
          existingCombination.sku = combination.sku;
          existingCombination.stock = combination.stock;
          existingCombination.is_deleted = 'N';
          existingCombination.image = combination.image;
          updatedCombinations.push(existingCombination);

          // Remove from existing list to track remaining items that need to be deleted
          existingCombinations = existingCombinations.filter(
              (ec) => ec.id !== existingCombination.id
          );
      } else {
          // Create new combination if it does not exist
          const newCombination = new ProductAttributeCombination();
          newCombination.product = product;
          newCombination.variation = combination.variation;
          newCombination.price = combination.price;
          newCombination.stock = combination.stock;
          newCombination.sku = combination.sku;
          newCombination.is_deleted = 'N';
          newCombination.image = combination.image;
          newCombinations.push(newCombination);
      }
    }

    // Mark any remaining old combinations as deleted
    for (const oldCombination of existingCombinations) {
      oldCombination.is_deleted = 'Y';
      await this.productAttributeCombinationRepository.save(oldCombination);
    }

    // Save updated and new combinations
    await this.productAttributeCombinationRepository.save([...updatedCombinations, ...newCombinations]);

    await this.productSpecificationRepository.delete({product:product});

    if (
        createProductDto.specifications &&
        createProductDto.specifications.length > 0
    ) {
      const specifications: ProductSpecification[] =
          createProductDto.specifications.map((spec) => {
            const productSpec = new ProductSpecification();
            productSpec.name = spec.name;
            productSpec.value = spec.value;
            productSpec.product = product;
            return productSpec;
          });

      await this.productSpecificationRepository.save(specifications);
    }


    if (product.brand) {
      await this.brandRepository.increment({ id: product.brand.id }, 'total_products', 1);
    }

    // Update bundle product mapping
    await this.bundleProductRepository.delete({ product: product });

    if (createProductDto.vendor_bundle_id) {
      const bundleVendor = await this.bundlePackageVendorRepository.findOneBy({ id: createProductDto.vendor_bundle_id });

      if (bundleVendor) {
        const bundleProduct = new BundleProduct();
        bundleProduct.product = product;
        bundleProduct.bundle_package_vendor = bundleVendor;
        await this.bundleProductRepository.save(bundleProduct);
      }
    }

    return product;
  }

  async getSuggestedCategories(product_id: string, limit: number): Promise<any[]> {
    // Fetch product to get its category
    const product = await this.productRepository.findOne({
      where: { id: product_id },
      relations: ['category'],
    });
    console.log('Product:', product);
  
    if (!product || !product.category) {
      throw new NotFoundException('Product or category not found.');
    }
  
    const categoryId = product.category.id;
    console.log('Category ID:', categoryId);
  
    // Get subcategories for the product's category
    const subCategories = await this.subCategoryRepository.find({
      where: { category: { id: categoryId } },
      take: limit,
      relations: ['category'], // ensure we can access parent category
    });
    console.log('Subcategories:', subCategories);
  
    const formattedSubCategories = subCategories.map((subCat) => ({
      id: subCat.id,
      name: subCat.name,
      icon: subCat.icon,
      type: 'sub_category',
      parent_id: subCat.category?.id,
    }));
  
    if (formattedSubCategories.length >= limit) {
      return formattedSubCategories;
    }
  
    // If not enough subcategories, get random categories (excluding current one)
    const remainingSlots = limit - formattedSubCategories.length;
    const randomCategories = await this.categoryRepository
      .createQueryBuilder('category')
      .where('category.id != :categoryId', { categoryId })
      .orderBy('RAND()')
      .take(remainingSlots)
      .getMany();
  
    console.log('Random Categories:', randomCategories);
  
    const formattedRandomCategories = randomCategories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      icon: cat.icon,
      type: 'category',
      parent_id: null,
    }));
  
    return [...formattedSubCategories, ...formattedRandomCategories];
  }

  async moveToRecycleBin(productId: string): Promise<string> {
    const product = await this.productRepository.findOne({
      where: { id: productId, is_deleted: false },
      relations: ['shop', 'shop.vendor'],
    });

    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    if (product?.catalog_product_id) {
      throw new BadRequestException('Manage this listing through the wholesale catalog.');
    }
    const vendor = product.shop?.vendor;

    if (!vendor || vendor.is_deleted || vendor.status !== 'ACTIVE') {
      throw new BadRequestException('Invalid vendor or shop.');
    }

    // Find Recycle Bin bundle for this vendor
    const recycleBinBundle = await this.bundlePackageVendorRepository.createQueryBuilder('bundleVendor')
      .leftJoinAndSelect('bundleVendor.bundlePackage', 'bundlePackage')
      .where('bundleVendor.vendor = :vendorId', { vendorId: vendor.id })
      .andWhere('bundlePackage.bundle_package_name = :name', { name: 'Recycle Bin' })
      .andWhere('(bundleVendor.expire_date IS NULL OR bundleVendor.expire_date >= :today)', {
        today: moment().startOf('day').toDate(),
      })
      .getOne();

    if (!recycleBinBundle) {
      throw new NotFoundException('Recycle Bin bundle not found for this vendor.');
    }

    // Remove product from any existing bundle
    await this.bundleProductRepository.delete({ product: { id: productId } });

    product.is_deleted = true;
    await this.productRepository.save(product);
    
    if (product.shop?.vendor?.id) {
      await this.vendorService.updateVendorProductCount(product.shop.vendor.id, false);
    }

    // Move product to Recycle Bin bundle
    const bundleProduct = new BundleProduct();
    bundleProduct.product = product;
    bundleProduct.bundle_package_vendor = recycleBinBundle;

    await this.bundleProductRepository.save(bundleProduct);

    return 'Product successfully moved to Recycle Bin.';
  }
}
