import {
  Column,
  Entity, Index, JoinTable, ManyToOne, OneToMany,
  PrimaryGeneratedColumn,

} from 'typeorm';
import {Auditable} from "../../common/base-entity";
import {ProductAttributeCombination} from "../../product-attribute-combination/entities/product-attribute-combination.entity";
import {AttributeValue} from "../../attribute-value/entities/attribute-value.entity";
import {Shop} from "../../shop/entities/shop.entity";
import {Brand} from "../../brand/entities/brand.entity";
import {SubSubCategory} from "../../sub-sub-category/entities/sub-sub-category.entity";
import {SubCategory} from "../../sub-category/entities/sub-category.entity";
import {Category} from "../../category/entities/category.entity";
import {ProductType} from "../../product-type/entities/product-type.entity";
import {ProductImage} from "../../product-image/entities/product-image.entity";
import { Review } from 'src/review/entities/review.entity';
import {OrderProduct} from "../../order-product/entities/order-product.entity";
import {SubSubSubCategory} from "../../sub-sub-sub-category/entities/sub-sub-sub-category.entity";
import { BOOLEAN_TYPE, DISCOUNTMETHOD, IS_APPROVED_METHOD, TAXMODEL } from 'src/utils/types';
import {CartProduct} from "../../cart/entities/cart-product.entity";
import { WishListProduct } from 'src/wish-list/entities/wish-list-product.entity';
import { QuotationItem } from 'src/quotation-cart/entities/quotation-item.entity';
import {QuotationRequestsProduct} from "../../quotation-requests-product/entities/quotation-requests-product.entity";
import { ProductSpecification } from 'src/product_specification/entities/product_specification.entity';
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';

@Index('IDX_products_search_fulltext', ['name', 'search_tag'], {
  fulltext: true,
})
@Index('UQ_catalog_shop', ['catalog_product_id', 'shop'], { unique: true })
@Entity('products')
export class Product extends Auditable{
  @Column({ type: 'varchar', length: 36, nullable: true })
  catalog_product_id: string | null;

  @Column({ type: 'json', nullable: true, select: false })
  catalog_details: Record<string, any> | null;

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'text' })
  short_description: string;

  @Index()
  @Column({ type: 'varchar', length: 120 })
  slug: string;

  @Column({ type: 'varchar', length: 191, nullable: true })
  unit: string;

  @Column({ type: 'boolean', default: false })
  free_shipping: boolean;

  @Column({ type: 'boolean', default: false })
  refundable: boolean;

  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;

  @Column({ type: 'varchar', length: 255 })
  thumbnail: string;

  @Index()
  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_featured: string;

  @Column({ type: 'varchar', length: 30 })
  video_provider: string;

  @Column({ type: 'varchar', length: 255 })
  video_url: string;

  @Column({ type: 'enum', enum: IS_APPROVED_METHOD })
  is_approved: string;

  @Column({ type: 'double' })
  unit_price: number;

  @Column({ type: 'varchar', length: 3, nullable: true })
  price_currency: string | null;

  @Column({ type: 'double' })
  purchase_price: number;

  @Index()
  @Column({ type: 'int' })
  order_count : number;

  @Column({ type: 'float', default: 0, nullable: true })
  average_rating: number;

  @Column({ type: 'int', default: 0 })
  review_count : number;

  @Column({ type: 'double' })
  tax: number;

  @Column({ type: 'varchar', length: 80 })
  tax_type: string;

  @Column({ type: 'enum', enum: TAXMODEL })
  tax_model: string;

  @Column({ type: 'double' })
  discount: number;

  @Column({ type: 'enum', enum: DISCOUNTMETHOD })
  discount_type: string;

  @Column({ type: 'int' })
  current_stock: number;

  @Column({ type: 'int' })
  view_count: number;

  @Column({ type: 'int' })
  minimum_order_qty: number;

  @Column({ type: 'tinyint', width: 1 })
  status: number;

  @Column({ type: 'varchar', length: 191 })
  meta_title: string;

  @Column({ type: 'varchar', length: 255 })
  display_message: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  sku: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_new_product: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  badge_label: string;

  @Column({ type: 'varchar', length: 191 })
  meta_description: string;

  @Column({ type: 'varchar', length: 191 })
  meta_image: string;

  @Column({ type: 'tinyint', width: 1,default:0 })
  request_status: number;

  @Column({ type: 'text' })
  denied_note: string;

  @Column({ type: 'double', precision: 8, scale: 2 })
  shipping_cost: number;

  @Column({ type: 'int' })
  shipping_days: number;

  @Column({ type: 'boolean', default: false })
  is_multiply_qty: boolean;

  @Column({ type: 'boolean', default: false })
  is_quotation_enabled: boolean;

  @Column({ type: 'boolean', default: true })
  is_buy_enabled: boolean;

  @Column({ type: 'boolean', default: true })
  is_show_stock: boolean;


  @Column({ type: 'boolean', default: false })
  is_shipping_available: boolean;


  @Column({ type: 'boolean', default: false })
  is_pickup_available: boolean;

  @Column({ type: 'boolean', default: false })
  is_processing_fee: boolean;

  @Column({ type: 'double', default: 0 })
  processing_fee: number;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_stock_clearance: string;

  @Column({ type: 'text', nullable: true })
  search_tag: string;

  @ManyToOne(() => ProductType, (obj) => obj.products)
  product_type: ProductType;

  @ManyToOne(() => Category, (obj) => obj.products)
  category: Category;

  @ManyToOne(() => SubCategory, (obj) => obj.products)
  sub_category: SubCategory;

  @ManyToOne(() => SubSubCategory, (obj) => obj.products)
  sub_sub_category: SubSubCategory;

  @ManyToOne(() => SubSubSubCategory, (obj) => obj.products)
  sub_sub_sub_category: SubSubSubCategory;

  @ManyToOne(() => Brand, (obj) => obj.products)
  brand: Brand;

  @ManyToOne(() => Shop, (obj) => obj.products)
  shop: Shop;

  @OneToMany(() => ProductAttributeCombination, (combination) => combination.product)
  combination: ProductAttributeCombination[];

  @OneToMany(() => ProductImage, (obj) => obj.product)
  image: ProductImage[];

  // Relation to attribute values for the product
  @OneToMany(() => AttributeValue, (obj) => obj.product)
  attributeValue: AttributeValue[];

  @OneToMany(() => OrderProduct, (o) => o.product)
  orderProducts: OrderProduct[];

  @OneToMany(() => BundleProduct, (o) => o.product)
  bundleProducts: BundleProduct[];

  @OneToMany(() => QuotationRequestsProduct, (o) => o.product)
  quotationRequestsProducts: QuotationRequestsProduct[];

  @OneToMany(() => Review, (obj) => obj.product)
  reviews: Review[];

  @OneToMany(() => CartProduct, (o) => o.product)
  cartProducts: CartProduct[];

  @OneToMany(() => WishListProduct, (o) => o.product)
  wishlistProducts: WishListProduct[];

  @OneToMany(() => QuotationItem, (o) => o.product)
  quotationItems: QuotationItem[];

  @OneToMany(() => ProductSpecification, (o) => o.product)
  specifications: ProductSpecification[];
}
