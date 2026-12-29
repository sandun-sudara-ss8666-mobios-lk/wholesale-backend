import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Shop } from '../shop/entities/shop.entity';

@Entity('customer_segment_rules')
@Unique('UQ_customer_segment_shop_name', ['shopId', 'segment'])
export class CustomerSegmentRule {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  shopId: number;

  @ManyToOne(() => Shop, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shopId' })
  shop: Shop;

  @Column({ type: 'varchar', length: 16 })
  segment: string;

  @Column({ type: 'int', nullable: true })
  frequencyMin: number | null;

  @Column({ type: 'int', nullable: true })
  frequencyMax: number | null;

  @Column({ type: 'varchar', length: 16, default: 'LAST_30_DAYS' })
  frequencyPeriod: 'LAST_30_DAYS' | 'ALL_TIME' | 'MONTH';

  @Column({ type: 'decimal', precision: 15, scale: 2, nullable: true })
  spendMin: number | null;

  @Column({ type: 'varchar', length: 16, default: 'LAST_30_DAYS' })
  spendPeriod: 'LAST_30_DAYS' | 'ALL_TIME' | 'MONTH';
}
