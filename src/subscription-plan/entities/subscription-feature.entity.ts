import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Auditable } from '../../common/base-entity';
import { SubscriptionPlanFeature } from './subscription-plan-feature.entity';

export enum FeatureValueType {
  BOOLEAN = 'boolean',
  INTEGER = 'integer',
  DECIMAL = 'decimal',
  STRING = 'string',
  ENUM = 'enum',
}

@Entity('subscription_feature')
export class SubscriptionFeature extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100, unique: true })
  feature_key: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'enum', enum: FeatureValueType })
  value_type: FeatureValueType;

  @OneToMany(
    () => SubscriptionPlanFeature,
    (planFeature) => planFeature.feature,
  )
  plan_features: SubscriptionPlanFeature[];
}
