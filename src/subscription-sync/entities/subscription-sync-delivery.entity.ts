import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Auditable } from '../../common/base-entity';
import { ServiceProvider } from '../../service-provider/entities/service-provider.entity';
import { SubscriptionSyncEvent } from './subscription-sync-event.entity';

export enum SubscriptionSyncDeliveryStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
}

@Entity('subscription_sync_delivery')
@Unique('UQ_subscription_sync_delivery_event_provider', [
  'sync_event_id',
  'service_provider_id',
])
export class SubscriptionSyncDelivery extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  sync_event_id: number;

  @Column({ type: 'int' })
  service_provider_id: number;

  @Column({ type: 'varchar', length: 2048 })
  webhook_url: string;

  @Column({
    type: 'enum',
    enum: SubscriptionSyncDeliveryStatus,
    default: SubscriptionSyncDeliveryStatus.PENDING,
  })
  status: SubscriptionSyncDeliveryStatus;

  @Column({ type: 'int', default: 0 })
  attempt_count: number;

  @Column({ type: 'timestamp', nullable: true })
  next_retry_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  last_attempt_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  processing_started_at: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  delivered_at: Date | null;

  @Column({ type: 'int', nullable: true })
  last_response_status: number | null;

  @Column({ type: 'text', nullable: true })
  last_error: string | null;

  @ManyToOne(() => SubscriptionSyncEvent, (event) => event.deliveries, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'sync_event_id' })
  event: SubscriptionSyncEvent;

  @ManyToOne(() => ServiceProvider, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'service_provider_id' })
  service_provider: ServiceProvider;
}
