import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional } from 'class-validator';
import { VENDOR_SUBSCRIPTION_STATUS } from '../../utils/types';

export class UpdateVendorSubscriptionDto {
  @Type(() => Number)
  @IsInt()
  externalRefId: number;

  @IsEnum(VENDOR_SUBSCRIPTION_STATUS)
  subscription_status: VENDOR_SUBSCRIPTION_STATUS;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  subscription_plan_id?: number;
}
