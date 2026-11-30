import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { FeatureValueType } from '../entities/subscription-feature.entity';

export class CreateSubscriptionFeatureDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-z][a-z0-9_]*$/, {
    message: 'feature_key must use lowercase snake_case',
  })
  feature_key: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEnum(FeatureValueType)
  value_type: FeatureValueType;
}

export class UpdateSubscriptionFeatureDto {
  @IsInt()
  id: number;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/, {
    message: 'feature_key must use lowercase snake_case',
  })
  feature_key?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsEnum(FeatureValueType)
  value_type?: FeatureValueType;
}
