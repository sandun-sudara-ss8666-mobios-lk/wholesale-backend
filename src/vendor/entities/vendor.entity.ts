import { Exclude } from 'class-transformer';
import { Auditable } from 'src/common/base-entity';
import { Shop } from 'src/shop/entities/shop.entity';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  AfterInsert,
  AfterUpdate,
  OneToMany,
  OneToOne,
  JoinColumn, ManyToOne,
  Index,
} from 'typeorm';
import { VendorBankDetails } from './vendor-bank-details.entity';
import {SubscriptionPlan} from "../../subscription-plan/entities/subscription-plan.entity";
import {OrderProduct} from "../../order-product/entities/order-product.entity";
import {BundlePackageVendor} from "../../bundle-package-vendor/entities/bundle-package-vendor.entity";
import { VendorReview } from 'src/vendor-review/entities/vendor-review.entity';
import {Orders} from "../../orders/entities/order.entity";
import { BOOLEAN_TYPE, EXTERNAL_TYPE, VENDOR_SUBSCRIPTION_STATUS } from 'src/utils/types';
import {Transaction} from "../../transaction/entities/transaction.entity";
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';
import { Payment } from 'src/payments/entities/payment.entity';
import { SubVendor } from 'src/sub_vendors/entities/sub_vendor.entity';
import { SubAdmin } from 'src/sub_admin/entities/sub_admin.entity';
import { TemplatePage } from 'src/template-page/entities/template-page.entity';
import { User } from 'src/user/entities/user.entity';
import { Template } from 'src/template/entities/template.entity';
import { Offer } from 'src/offer/entities/offer.entity';
import { OfferCode } from 'src/offer/entities/offer-code.entity';

@Entity('vendors') // Table name in the database
@Index('UQ_vendor_external_ref_id', ['externalRefId'], { unique: true })
export class Vendor extends Auditable {
  @Column({ type: 'datetime', precision: 6, nullable: true })
  catalog_last_login: Date;

  @Column({ type: 'datetime', precision: 6, nullable: true })
  catalog_previous_login: Date;

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  f_name: string;

  @Column({ type: 'varchar', length: 255 })
  l_name: string;

  @Column({ type: 'varchar', length: 10, nullable: true })
  country_code: string;

  @Column({ type: 'varchar', length: 20, unique: true })
  phone: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  image: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Exclude()
  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ type: 'varchar', length: 50, default: 'INACTIVE' })
  status: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  person_designation: string;

  // @Column({ type: 'varchar', length: 255, nullable: true })
  // bank_name: string;
  //
  // @Column({ type: 'varchar', length: 255, nullable: true })
  // branch: string;
  //
  // @Column({ type: 'varchar', length: 255, nullable: true })
  // account_no: string;

  // @Column({ type: 'varchar', length: 255, nullable: true })
  // holder_name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  auth_token: string;

  @Column({ type: 'float', default: 0, nullable: true })
  sales_commission_percentage: number;

  @Column({ type: 'float', default: 0, nullable: true })
  gst: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cm_firebase_token: string;

  @Column({ type: 'int', default: 0, nullable: true })
  pos_status: number;

  @Column({ type: 'float', default: 0 })
  minimum_order_amount: number;

  @Column({ type: 'varchar', length: 50, nullable: true })
  free_delivery_status: string;

  @Column({ type: 'float', default: 0, nullable: true })
  free_delivery_over_amount: number;

  @Column({ type: 'varchar', length: 50, default: 'en' })
  app_language: string;

  @Exclude()
  @Column({ type: 'varchar', length: 255, nullable: true })
  temporary_otp: string | null;

  @Exclude()
  @Column({ type: 'timestamp', nullable: true })
  temp_otp_exp: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  billing_date: Date | null;

  @Column({ type: 'int', default: 0 })
  product_count : number;

  @Column({ type: 'int', default: 0 })
  order_count : number;

  @Column({ type: 'int', default: 0 })
  review_count : number;

  @Exclude()
  @Column({ type: 'text', nullable: true })
  refresh_token: string;

  @Exclude()
  @Column({ type: 'varchar', length: 255, nullable: true })
  preview_token: string | null;

  @Exclude()
  @Column({ type: 'timestamp', nullable: true })
  preview_token_expiry: Date | null;

  @Exclude()
  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_trusted: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_verified: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_subscription_expired: string;

  @Column({
    type: 'enum',
    enum: VENDOR_SUBSCRIPTION_STATUS,
    nullable: true,
  })
  subscription_status: VENDOR_SUBSCRIPTION_STATUS | null;

  @Column({ type: 'float', default: 0, nullable: true })
  average_rating: number;

  @Column({ type: 'int', nullable: true })
  externalRefId: number | null;

  @Column({ type: 'enum', enum: EXTERNAL_TYPE, nullable: true })
  externalType: EXTERNAL_TYPE | null;

  @OneToOne(() => Shop, (shop) => shop.vendor)
  @JoinColumn()
  shop: Shop;

  @OneToOne(() => VendorBankDetails, vendorBankDetails => vendorBankDetails.vendor)
  bankDetails: VendorBankDetails;

  @ManyToOne(() => SubscriptionPlan, (obj) => obj.vendor)
  subscriptionPlan: SubscriptionPlan;

  @OneToMany(() => BundlePackageVendor, (o) => o.bundlePackage)
  bundlePackageVendor: BundlePackageVendor[];

  @OneToMany(() => VendorReview, (obj) => obj.vendor)
  reviews: VendorReview[];

  @OneToMany(() => BundleProduct, (obj) => obj.vendor)
  bundleProducts: BundleProduct[];

  @OneToMany(() => Payment, (obj) => obj.vendor)
  payments: Payment[];

  @OneToMany(() => SubVendor, (obj) => obj.main_vendor)
  sub_vendors: SubVendor[];

  @ManyToOne(() => SubAdmin, (subAdmin) => subAdmin.vendors, { nullable: true })
  @JoinColumn()
  sub_admin: SubAdmin;

  @OneToMany(() => TemplatePage, (o) => o.vendor)
  template_pages: TemplatePage[];

  @ManyToOne(() => Template, (obj) => obj.vendor)
  template: Template;

  @OneToMany(() => User, (o) => o.vendor)
  users: User[];

  // @OneToMany(() => Transaction, (o) => o.vendor)
  // transactions: Transaction[];


  // @OneToMany(() => Shop, (shop) => shop.vendor)
  // shops: Shop[];

  // @OneToMany(() => Order, (order) => order.vendor)
  // orders: Order[];

  // @OneToMany(() => Product, (product) => product.vendor)
  // product: Product[];

  // @OneToOne(() => VendorWallet, (wallet) => wallet.vendor)
  // wallet: VendorWallet;

  @OneToMany(() => Offer, (offer) => offer.vendor)
  offers: Offer[];

  @OneToMany(() => OfferCode, (code) => code.vendor)
  offerCodes: OfferCode[];

  // Lifecycle hooks to simulate the behavior in Laravel's boot() method
  @AfterInsert()
  @AfterUpdate()
  private updateStorageMetadata(): void {
    const storageFields = ['image'];
    const storage = 'public'; // Default storage
    for (const field of storageFields) {
      if (this[field]) {
        console.log(
          `Update storage metadata for ${field}: ${this[field]} with storage: ${storage}`,
        );
        // Implement actual storage logic if needed
      }
    }
  }
}
