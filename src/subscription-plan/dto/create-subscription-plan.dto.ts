import {
  IsArray,
  IsInt,
  IsNumber,
  IsNotEmpty,
  IsBoolean,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PlanFeatureValueDto } from './plan-feature.dto';

export class CreateSubscriptionPlanDto {
  @IsOptional()
  id: number;

  @IsOptional()
  product_count: number;

  @IsOptional()
  service_count: number;

  @IsInt()
  @IsNotEmpty()
  feature_product_count: number;

  @IsInt()
  @IsNotEmpty()
  new_product_count: number;

  @IsInt()
  @IsNotEmpty()
  banner_count: number;

  @IsBoolean()
  @IsNotEmpty()
  is_quotation_enabled: boolean;

  @IsBoolean()
  @IsNotEmpty()
  is_store_enabled: boolean;

  @IsBoolean()
  @IsNotEmpty()
  is_verified_badge_enabled: boolean;

  @IsNumber()
  @IsNotEmpty()
  price: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  setup_price?: number;

  @IsInt()
  @IsNotEmpty()
  subscription_days: number;

  @IsInt()
  @IsNotEmpty()
  payment_reminder_days: number;

  @IsInt()
  @IsNotEmpty()
  grace_period_days: number;

  @IsNotEmpty()
  subscription_name: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlanFeatureValueDto)
  features?: PlanFeatureValueDto[];
}
