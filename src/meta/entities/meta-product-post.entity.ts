import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Product } from '../../product/entities/product.entity';
import { Shop } from '../../shop/entities/shop.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';

export type MetaProductPostStatus = 'PENDING' | 'POSTED' | 'FAILED';

@Entity('meta_product_posts')
@Unique('UQ_meta_product_posts_vendor_product', ['vendorId', 'productId'])
@Index('IDX_meta_product_posts_vendor_status', ['vendorId', 'status'])
export class MetaProductPost {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'vendor_id', type: 'int' })
  vendorId: number;

  @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendor_id' })
  vendor: Vendor;

  @Column({ name: 'shop_id', type: 'int' })
  shopId: number;

  @ManyToOne(() => Shop, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shop_id' })
  shop: Shop;

  @Column({ name: 'product_id', type: 'varchar', length: 36 })
  productId: string;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ name: 'page_id', type: 'varchar', length: 64 })
  pageId: string;

  @Column({ name: 'page_name', type: 'varchar', length: 255 })
  pageName: string;

  @Column({ name: 'fb_post_id', type: 'varchar', length: 128, nullable: true })
  fbPostId: string | null;

  @Column({ name: 'post_url', type: 'varchar', length: 512, nullable: true })
  postUrl: string | null;

  @Column({ name: 'product_url', type: 'varchar', length: 512 })
  productUrl: string;

  @Column({ name: 'status', type: 'varchar', length: 20 })
  status: MetaProductPostStatus;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ name: 'posted_at', type: 'datetime', precision: 6, nullable: true })
  postedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', precision: 6 })
  updatedAt: Date;
}
