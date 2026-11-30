import { IsDefined, IsInt, IsOptional, IsString } from 'class-validator';

export class PlanFeatureValueDto {
  @IsOptional()
  @IsInt()
  feature_id?: number;

  @IsOptional()
  @IsString()
  feature_key?: string;

  @IsDefined()
  value: unknown;

  @IsOptional()
  @IsString()
  display_text?: string;
}

export class AssignPlanFeatureDto extends PlanFeatureValueDto {
  @IsInt()
  plan_id: number;
}

export class UpdatePlanFeatureDto {
  @IsInt()
  plan_id: number;

  @IsInt()
  feature_id: number;

  @IsDefined()
  value: unknown;

  @IsOptional()
  @IsString()
  display_text?: string;
}

export class PlanFeaturesDto {
  @IsInt()
  plan_id: number;
}
