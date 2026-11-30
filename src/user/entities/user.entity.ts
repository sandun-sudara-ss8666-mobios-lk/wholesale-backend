import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Auditable } from '../../common/base-entity';
import { WishList } from '../../wish-list/entities/wish-list.entity';
import { Cart } from '../../cart/entities/cart.entity';
import { Review } from '../../review/entities/review.entity';
import { Orders } from '../../orders/entities/order.entity';
import { QuotationCart } from '../../quotation-cart/entities/quotation-cart.entity';
import { UserAddress } from '../../user-address/entities/user-address.entity';
import { QuotationRequest } from '../../quotation-requests/entities/quotation-request.entity';
import { Exclude } from 'class-transformer';
import { Transaction } from '../../transaction/entities/transaction.entity';
import { Payment } from '../../payments/entities/payment.entity';
import { STATUS, USER_TYPE } from '../../utils/types';
import { Vendor } from '../../vendor/entities/vendor.entity';

@Entity('users')
export class User extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  f_name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  l_name: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  image: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string;

  @Column({ type: 'enum', enum: STATUS, default: STATUS.ACTIVE })
  status: string;

  @Column({ type: 'timestamp', nullable: true })
  email_verified_at: Date | null;

  @Exclude()
  @Column({ type: 'varchar', length: 255, nullable: true })
  password: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  remember_token: string | null;

  @Exclude()
  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  street_address: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  country: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  city: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  zip: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  house_no: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  apartment_no: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cm_firebase_token: string | null;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @Column({ type: 'varchar', length: 4, nullable: true })
  payment_card_last_four: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  payment_card_brand: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  payment_card_fawry_token: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  login_medium: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  social_id: string | null;

  @Column({ type: 'boolean', default: false })
  is_phone_verified: boolean;

  @Exclude()
  @Column({ type: 'varchar', length: 255, nullable: true })
  temporary_otp: string | null;

  @Exclude()
  @Column({ type: 'timestamp', nullable: true })
  temp_otp_exp: Date | null;

  @Exclude()
  @Column({ type: 'text', nullable: true })
  refresh_token: string;

  @Column({ type: 'boolean', default: false })
  is_email_verified: boolean;

  @Column({ type: 'float', default: 0 })
  wallet_balance: number;

  @Column({ type: 'float', default: 0 })
  loyalty_point: number;

  @Column({ type: 'int', default: 0 })
  login_hit_count: number;

  @Column({ type: 'boolean', default: false })
  is_temp_blocked: boolean;

  @Column({ type: 'enum', enum: USER_TYPE, default: USER_TYPE.NON_CORPORATE })
  user_type: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  company_name: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  company_contact_number: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  designation: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  br_document: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  br_number: string;

  // @Column({ type: 'varchar', length: 255, nullable: true })
  // temporary_token: string | null;

  // @Column({ type: 'timestamp', nullable: true })
  // temp_block_time: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  referral_code: string | null;

  @Column({ type: 'int', nullable: true })
  referred_by: number | null;

  @OneToOne(() => WishList, (wishlist) => wishlist.user)
  @JoinColumn({ name: 'wish_list_id' })
  wish_list: WishList;

  @OneToOne(() => Cart, (cart) => cart.user)
  @JoinColumn({ name: 'cart_id' })
  cart: Cart;

  @OneToOne(() => QuotationCart, (quotation) => quotation.user)
  @JoinColumn({ name: 'quotation_id' })
  quotations: QuotationCart;

  @OneToMany(() => Review, (obj) => obj.product)
  reviews: Review[];

  // @OneToMany(() => Wishlist, (wishlist) => wishlist.user)
  // wish_list: Wishlist[];

  // @OneToMany(() => Order, (order) => order.user)
  // orders: Order[];

  // @OneToMany(() => ShippingAddress, (address) => address.user)
  // addresses: ShippingAddress[];

  // @OneToMany(() => RefundRequest, (refundRequest) => refundRequest.user)
  // refund_orders: RefundRequest[];

  // @OneToMany(() => ProductCompare, (compare) => compare.user)
  // compare_list: ProductCompare[];

  @OneToMany(() => Orders, (o) => o.user)
  orders: Orders[];

  @OneToMany(() => QuotationRequest, (o) => o.user)
  quotationRequests: QuotationRequest[];

  @OneToMany(() => UserAddress, (address) => address.user)
  address: UserAddress[];

  @OneToMany(() => Payment, (obj) => obj.user)
  payments: Payment[];

  @ManyToOne(() => Vendor, (obj) => obj.users)
  vendor: Vendor;

  // @OneToMany(() => Transaction, (o) => o.user)
  // transactions: Transaction[];

}
