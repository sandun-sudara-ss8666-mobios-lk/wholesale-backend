import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Auditable } from '../../common/base-entity';
import { SubscriptionPlan } from './subscription-plan.entity';
import { SubscriptionFeature } from './subscription-feature.entity';

@Entity('subscription_plan_feature')
@Unique('UQ_subscription_plan_feature', ['plan_id', 'feature_id'])
@Check(
  'CHK_subscription_plan_feature_single_value',
  '(`value_boolean` IS NOT NULL) + (`value_integer` IS NOT NULL) + (`value_decimal` IS NOT NULL) + (`value_string` IS NOT NULL) = 1',
)
export class SubscriptionPlanFeature extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  plan_id: number;

  @Column({ type: 'int' })
  feature_id: number;

  @Column({ type: 'boolean', nullable: true })
  value_boolean: boolean | null;

  @Column({ type: 'int', nullable: true })
  value_integer: number | null;

  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true })
  value_decimal: string | null;

  @Column({ type: 'text', nullable: true })
  value_string: string | null;

  @Column({ type: 'text', nullable: true })
  display_text: string | null;

  @ManyToOne(() => SubscriptionPlan, (plan) => plan.plan_features, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'plan_id' })
  plan: SubscriptionPlan;

  @ManyToOne(() => SubscriptionFeature, (feature) => feature.plan_features, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'feature_id' })
  feature: SubscriptionFeature;
}
