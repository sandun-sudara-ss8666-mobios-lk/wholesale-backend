import { Vendor } from 'src/vendor/entities/vendor.entity';
import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn, ManyToOne, OneToMany,
} from 'typeorm';
import {Auditable} from "../../common/base-entity";
import {Product} from "../../product/entities/product.entity";
import { ShopBanner } from 'src/shop-banner/entities/shop-banner.entity';
import { ShopDeliveryDistrict } from 'src/shop-delivery-districts/entities/shop-delivery-district.entity';

@Entity('shops')
export class Shop extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  // Customer-facing label only; does not change prices or payment currency.
  @Column({ type: 'varchar', length: 3, default: 'LKR' })
  display_currency: string;

  @Column({ type: 'boolean', default: false })
  currency_locked: boolean;

  @Column({ type: 'varchar', length: 255, unique: true, nullable: true })
  slug: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  certificate_status: string | null;

  @Column({ type: 'text', nullable: true })
  address_line1: string;

  @Column({ type: 'text', nullable: true })
  address_line2: string;

  @Column({ type: 'varchar', length: 255, nullable: true, default: 'Colombo' })
  district: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  city: string;

  @Column({ type: 'varchar', nullable: true })
  zip_code: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  contact: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  contact2: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  whatsapp_number: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  image: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cover_image: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string;

  @Column({ type: 'text', nullable: true })
  about_us: string;
  
  @Column({ type: 'text', nullable: true })
  contact_us: string;

  @Column({ type: 'text', nullable: true })
  branch_network: string;

  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  bottom_banner: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  offer_banner: string | null;

  @Column({ type: 'date', nullable: true })
  vacation_start_date: string | null;

  @Column({ type: 'date', nullable: true })
  vacation_end_date: string | null;

  @Column({ type: 'text', nullable: true })
  vacation_note: string | null;

  @Column({ type: 'boolean', default: false })
  vacation_status: boolean;

  @Column({ type: 'boolean', default: false })
  temporary_close: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  image_storage_type: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  bottom_banner_storage_type: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  offer_banner_storage_type: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  banner_storage_type: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  website: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  business_type: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  br_number: string;

  @Column({ type: 'text', nullable: true })
  search_tag: string;

  @ManyToOne(() => Vendor, (vendor) => vendor.shop)
  vendor: Vendor;

  @OneToMany(() => ShopBanner, (banners) => banners.shop)
  banners: ShopBanner[];

  @OneToMany(() => Product, (product) => product.shop)
  products: Product[];

  @OneToMany(() => ShopDeliveryDistrict, shop => shop.shop)
  delivery_districts: ShopDeliveryDistrict[];

  bank_details?: any;
}
