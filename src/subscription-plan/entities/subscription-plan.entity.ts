/* eslint-disable prettier/prettier */
import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Auditable } from '../../common/base-entity';
import { Vendor } from '../../vendor/entities/vendor.entity';
import { SubscriptionPlanFeature } from './subscription-plan-feature.entity';

@Entity('subscription_plan') // Table name in the database
export class SubscriptionPlan extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 150 })
  subscription_name: string;

  @Column({ type: 'boolean', default: false })
  is_quotation_enabled: boolean;

  @Column({ type: 'boolean', default: false })
  is_store_enabled: boolean;

  @Column({ type: 'boolean', default: false })
  is_verified_badge_enabled: boolean;

  @Column({ type: 'varchar', length: 2 })
  is_default: string;

  @Column({ type: 'double' })
  price: number;

  @Column({
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => Number(value),
    },
  })
  setup_price: number;

  @Column({ type: 'int', default: 0 })
  subscription_days: number;

  @Column({ type: 'int', default: 0 })
  grace_period_days: number;

  @Column({ type: 'int', default: 0 })
  payment_reminder_days: number;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @Column({ type: 'boolean', default: false })
  sms_notifications_enabled: boolean;

  @Column({ type: 'int', default: 0 })
  sms_included_credits: number;

  @Column({ type: 'int', nullable: true })
  sms_price_cents: number | null;

  @Column({ type: 'int', default: 20 })
  sms_warning_threshold: number;

  @Column({ type: 'boolean', default: false })
  sms_bundle_topups_enabled: boolean;

  @OneToMany(() => Vendor, (o) => o.subscriptionPlan)
  vendor: Vendor[];

  @OneToMany(() => SubscriptionPlanFeature, (planFeature) => planFeature.plan)
  plan_features: SubscriptionPlanFeature[];
}
