import { IsEnum, IsNotEmpty, IsOptional } from "class-validator";
import { VENDOR_REPORT_TYPE } from "src/utils/types";

export class GenerateVendorReportDto {
  @IsEnum(VENDOR_REPORT_TYPE)
  @IsNotEmpty()
  type: VENDOR_REPORT_TYPE;

  @IsOptional()
  vendor_id?: number;

  @IsOptional()
  date_from?: string;

  @IsOptional()
  date_to?: string;

  @IsOptional()
  order_status?: string;

  @IsOptional()
  customer_name?: string;

  @IsOptional()
  product_name?: string;

  @IsOptional()
  product_id?: string;

  @IsOptional()
  page?: number;

  @IsOptional()
  limit?: number;
}