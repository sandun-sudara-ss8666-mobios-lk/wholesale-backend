import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Product } from '../../product/entities/product.entity';
import { ProductAttributeCombination } from '../../product-attribute-combination/entities/product-attribute-combination.entity';
import { Shop } from '../../shop/entities/shop.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';

@Entity('wholesale_operator')
export class WholesaleOperator {
  @PrimaryColumn({ type: 'enum', enum: ['main'] }) slot: 'main';
  @Column({ type: 'int', unique: true }) vendor_id: number;
  @ManyToOne(() => Vendor, { nullable: false })
  @JoinColumn({ name: 'vendor_id' })
  vendor: Vendor;
}

@Entity('wholesale_catalog')
@Index(['created_at', 'product_id'])
export class WholesaleCatalogEntry {
  @PrimaryColumn({ type: 'varchar', length: 36 }) product_id: string;
  @Column({ type: 'decimal', precision: 14, scale: 2 }) wholesale: string;
  @Column({ type: 'decimal', precision: 14, scale: 2 }) retail: string;
  @CreateDateColumn({ type: 'datetime', precision: 6 }) created_at: Date;
  @ManyToOne(() => Product, { nullable: false })
  @JoinColumn({ name: 'product_id' })
  product: Product;
}

@Entity('wholesale_listing')
export class WholesaleListing {
  @PrimaryColumn({ type: 'int' }) shop_id: number;
  @PrimaryColumn({ type: 'varchar', length: 36 }) product_id: string;
  @Column({ type: 'boolean', default: false }) published: boolean;
  @Column({ type: 'varchar', length: 200, nullable: true }) title:
    | string
    | null;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ type: 'json', nullable: true }) images: string[] | null;
  @Column({ type: 'decimal', precision: 14, scale: 2, nullable: true })
  selling_price: string | null;
  @ManyToOne(() => Shop, { nullable: false })
  @JoinColumn({ name: 'shop_id' })
  shop: Shop;
  @ManyToOne(() => WholesaleCatalogEntry, { nullable: false })
  @JoinColumn({ name: 'product_id' })
  catalogEntry: WholesaleCatalogEntry;
}

@Entity('wholesale_variant')
@Index(['product_id', 'variant_id'], { unique: true })
export class WholesaleVariant {
  @PrimaryColumn({ type: 'int' }) variant_id: number;
  @Column({ type: 'varchar', length: 36 }) product_id: string;
  @Column({ type: 'decimal', precision: 14, scale: 2 }) wholesale: string;
  @Column({ type: 'decimal', precision: 14, scale: 2 }) retail: string;
  @ManyToOne(() => ProductAttributeCombination, { nullable: false })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductAttributeCombination;
  @ManyToOne(() => WholesaleCatalogEntry, { nullable: false })
  @JoinColumn({ name: 'product_id' })
  catalogEntry: WholesaleCatalogEntry;
}

@Entity('wholesale_variant_price')
export class WholesaleVariantPrice {
  @PrimaryColumn({ type: 'int' }) shop_id: number;
  @PrimaryColumn({ type: 'varchar', length: 36 }) product_id: string;
  @PrimaryColumn({ type: 'int' }) variant_id: number;
  @Column({ type: 'decimal', precision: 14, scale: 2 }) selling_price: string;
  @ManyToOne(() => WholesaleListing, { nullable: false })
  @JoinColumn([
    { name: 'shop_id', referencedColumnName: 'shop_id' },
    { name: 'product_id', referencedColumnName: 'product_id' },
  ])
  listing: WholesaleListing;
  @ManyToOne(() => WholesaleVariant, { nullable: false })
  @JoinColumn([
    { name: 'product_id', referencedColumnName: 'product_id' },
    { name: 'variant_id', referencedColumnName: 'variant_id' },
  ])
  catalogVariant: WholesaleVariant;
}

@Entity('wholesale_event')
export class WholesaleEvent {
  @PrimaryGeneratedColumn({ type: 'bigint' }) id: string;
  @Column({ type: 'varchar', length: 32 }) kind: string;
  @Column({ type: 'varchar', length: 36 }) product_id: string;
  @Column({ type: 'int', nullable: true }) shop_id: number | null;
  @Column({ type: 'decimal', precision: 14, scale: 2, nullable: true })
  effective_price: string | null;
  @Column({ type: 'text', nullable: true }) storefront_link: string | null;
  @CreateDateColumn({ type: 'datetime', precision: 6 }) created_at: Date;
}

@Entity('wholesale_notification')
export class WholesaleNotification {
  @PrimaryColumn({ type: 'enum', enum: ['admin', 'vendor'] }) recipient_type:
    | 'admin'
    | 'vendor';
  @PrimaryColumn({ type: 'int' }) recipient_id: number;
  @PrimaryColumn({ type: 'bigint' }) event_id: string;
  @Column({ type: 'datetime', precision: 6, nullable: true })
  read_at: Date | null;
  @ManyToOne(() => WholesaleEvent, { nullable: false })
  @JoinColumn({ name: 'event_id' })
  event: WholesaleEvent;
}
