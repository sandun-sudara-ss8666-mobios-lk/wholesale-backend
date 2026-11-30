import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  Index,
} from 'typeorm';
import { Auditable } from 'src/common/base-entity';
import { Offer } from './offer.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Orders } from 'src/orders/entities/order.entity';

@Entity('offer_codes')
export class OfferCode extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 50, unique: true })
  code: string;

  @ManyToOne(() => Offer, (offer) => offer.codes, { onDelete: 'CASCADE' })
  offer: Offer;

  @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
  vendor: Vendor;

  @Index()
  @Column({ type: 'varchar', length: 30 })
  phone: string;

  @Index()
  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'boolean', default: false })
  is_used: boolean;

  @Column({ type: 'timestamp', nullable: true })
  used_at: Date | null;

  @ManyToOne(() => Orders, { nullable: true, onDelete: 'SET NULL' })
  order: Orders | null;
}
