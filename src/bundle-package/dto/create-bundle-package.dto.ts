import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateBundlePackageDto {
  @IsOptional()
  id: number;

  @IsOptional()
  product_count: number;

  @IsOptional()
  feature_product_count: number;

  @IsNumber()
  @IsNotEmpty()
  price: number;

  @IsNotEmpty()
  bundle_package_name: string;

  @IsOptional()
  banner_count: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  sms_credit_count: number;

  // @IsBoolean()
  // @IsOptional()
  // is_quotation_enabled: boolean;

  // @IsBoolean()
  // @IsOptional()
  // is_store_enabled: boolean;

  @IsInt()
  @IsNotEmpty()
  bundle_package_days: number;

  @IsOptional()
  @IsString()
  package_color: string;
}
