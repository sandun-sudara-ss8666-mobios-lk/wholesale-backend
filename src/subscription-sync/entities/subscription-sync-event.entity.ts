import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Auditable } from '../../common/base-entity';
import { SubscriptionPlan } from '../../subscription-plan/entities/subscription-plan.entity';
import { SubscriptionSyncDelivery } from './subscription-sync-delivery.entity';

export enum SubscriptionSyncEventType {
  CREATED = 'subscription-plan.created',
  UPDATED = 'subscription-plan.updated',
  INACTIVATED = 'subscription-plan.inactivated',
}

@Entity('subscription_sync_event')
export class SubscriptionSyncEvent extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 36, unique: true })
  event_id: string;

  @Column({ type: 'int' })
  subscription_plan_id: number;

  @Column({ type: 'int' })
  plan_version: number;

  @Column({ type: 'varchar', length: 64 })
  event_type: SubscriptionSyncEventType;

  @Column({ type: 'timestamp' })
  occurred_at: Date;

  @ManyToOne(() => SubscriptionPlan, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'subscription_plan_id' })
  subscription_plan: SubscriptionPlan;

  @OneToMany(() => SubscriptionSyncDelivery, (delivery) => delivery.event)
  deliveries: SubscriptionSyncDelivery[];
}
