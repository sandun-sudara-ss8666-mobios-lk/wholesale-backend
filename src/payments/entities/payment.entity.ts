import { Auditable } from 'src/common/base-entity';
import { User } from 'src/user/entities/user.entity';
import {DATA_TYPE, PAYMENT_METHOD, PAYMENT_STATUS_METHOD, TXN_TYPE} from 'src/utils/types';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

@Entity('payments')
export class Payment extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', nullable: true })
  msg_id: string;

  @Column({ type: 'varchar', nullable: true })
  clientRef: string;

  @Column({ type: 'varchar', nullable: true })
  reference_number: string;

  @Column({ type: 'varchar', nullable: true })
  tr_id: string;

  @Column({ type: 'varchar', nullable: true })
  merchant_rid: string;

  @Column({ type: 'varchar', nullable: true })
  return_url: string;

  @Column({ type: 'varchar', nullable: true })
  city: string;

  @Column({ type: 'varchar', nullable: true })
  country: string;

  @Column({ type: 'varchar', nullable: true })
  surname: string;

  @Column({ type: 'varchar', nullable: true })
  forename: string;

  @Column({ type: 'varchar', nullable: true })
  address: string;

  @Column({ type: 'varchar', nullable: true })
  email: string;

  @Column({ type: 'varchar', nullable: true })
  mobile: string;

  @Column({ type: 'varchar', nullable: true })
  currency: string;

  @Column({ type: 'varchar', nullable: true })
  operation: string;

  @Column({ type: 'varchar', nullable: true })
  bank_ref_id: string;

  @Column({ type: 'varchar', nullable: true })
  msisdn: string;

  @Column({ type: 'double' })
  amount: number;

  @Column({ type: 'json', nullable: true })
  bundle_snapshot: { bundle_package_days: number; sms_credit_count: number; product_count: number; banner_count: number; feature_product_count: number; bundle_package_name: string } | null;

  @Column({ type: 'varchar', nullable: true })
  remark: string;

  @Column({ type: 'varchar', nullable: true })
  payment_reject_note: string;

  @Column({ type: 'enum', enum: PAYMENT_STATUS_METHOD, default: PAYMENT_STATUS_METHOD.PENDING })
  payment_status: string;

  @Column({ type: 'enum', enum: PAYMENT_METHOD, default: PAYMENT_METHOD.CASH })
  payment_method: string;

  @Column({ type: 'enum', enum: DATA_TYPE })
  data_type: string;

  @Column({ type: 'enum', enum: TXN_TYPE })
  txn_type: string;

  @Column({ type: 'bigint' })
  data_id: number;

  @Column({ type: 'varchar', nullable: true })
  ref_image: string;

  @Column({ type: 'varchar', length: 1, default: 'N' })
  is_checked: string;

  @Column({ type: 'varchar', length: 1, default: 'N' })
  is_processed: string;

  @ManyToOne(() => User, (user) => user.payments)
  user: User;

  @ManyToOne(() => Vendor, (vendor) => vendor.payments)
  vendor: Vendor;

}
