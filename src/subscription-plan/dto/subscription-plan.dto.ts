import { IsBoolean, IsNotEmpty, IsInt, IsOptional } from 'class-validator';

export class SubscriptionPlanDto {
  @IsNotEmpty()
  @IsInt()
  page: number;

  @IsNotEmpty()
  @IsInt()
  limit: number;

  @IsOptional()
  vendor_id: number;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
