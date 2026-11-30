import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { Auditable } from 'src/common/base-entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { DISCOUNTMETHOD } from 'src/utils/types';
import { OfferCode } from './offer-code.entity';

@Entity('offers')
export class Offer extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
  vendor: Vendor;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: DISCOUNTMETHOD,
    default: DISCOUNTMETHOD.PERCENT,
  })
  discount_type: DISCOUNTMETHOD;

  @Column({ type: 'double', precision: 10, scale: 2 })
  discount_value: number;

  @Column({ type: 'int', default: 1 })
  priority: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  slice_label: string;

  @Column({ type: 'int', default: 1 })
  win_weight: number;

  @Column({ type: 'double', precision: 10, scale: 2, default: 0 })
  min_order_amount: number;

  @Column({ type: 'timestamp', nullable: true })
  start_date: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  end_date: Date | null;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;

  @OneToMany(() => OfferCode, (code) => code.offer)
  codes: OfferCode[];
}
