import {
  IsArray,
  IsInt,
  IsNumber,
  IsNotEmpty,
  IsBoolean,
  Max,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PlanFeatureValueDto } from './plan-feature.dto';

export class CreateSubscriptionPlanDto {
  @IsOptional()
  id: number;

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
  @IsBoolean()
  sms_notifications_enabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  sms_included_credits?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  sms_price_cents?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  sms_warning_threshold?: number;

  @IsOptional()
  @IsBoolean()
  sms_bundle_topups_enabled?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlanFeatureValueDto)
  features?: PlanFeatureValueDto[];
}
