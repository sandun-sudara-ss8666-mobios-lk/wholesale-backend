import { IsEnum, IsOptional, IsString } from 'class-validator';
import { REPORT_TYPE } from 'src/utils/types';

export class GenerateReportDto {
  @IsEnum(REPORT_TYPE)
  type: REPORT_TYPE;

  @IsOptional()
  @IsString()
  date_from?: string;

  @IsOptional()
  @IsString()
  date_to?: string;

  @IsOptional()
  order_status?: string;

  @IsOptional()
  top_count?: number;

  @IsOptional()
  vendor_id?: number;

  @IsOptional()
  sub_admin_id?: number;

  @IsOptional()
  page?: number;

  @IsOptional()
  limit?: number;
}
