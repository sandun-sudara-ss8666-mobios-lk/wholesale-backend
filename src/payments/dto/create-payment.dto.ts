import { IsOptional, IsUUID } from 'class-validator';

export class CreatePaymentDto {
  @IsOptional()
  @IsUUID()
  requestId?: string;

  @IsOptional()
  vendor_id?: number;

  @IsOptional()
  user_id?: number;

  @IsOptional()
  data_id?: number;

  @IsOptional()
  data_type: string;

  @IsOptional()
  payment_method: string;

  @IsOptional()
  remark?: string;

  @IsOptional()
  ref_image?: string;

  @IsOptional()
  name?: string;

  @IsOptional()
  page?: number;

  @IsOptional()
  limit?: number;

  @IsOptional()
  payment_status?: string;

  @IsOptional()
  return_url_base?: string;

  @IsOptional()
  sub_admin_id?: number;

  @IsOptional()
  is_foreign?: string;
}
