import { IsOptional } from 'class-validator';

export class SubVendorPropertyDto {
  @IsOptional()
  is_dashboard?: string;

  @IsOptional()
  is_order_management?: string;

  @IsOptional() 
  is_product_management?: string;

  @IsOptional() 
  is_quotation_management?: string;

  @IsOptional() 
  is_promotion_management?: string;

  @IsOptional() 
  is_help_and_support?: string;

  @IsOptional() 
  is_reports_and_analysis?: string;

  @IsOptional() 
  is_user_management?: string;

  @IsOptional() 
  is_system_settings?: string;
}
