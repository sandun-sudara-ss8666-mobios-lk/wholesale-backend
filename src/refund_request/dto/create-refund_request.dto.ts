import { IsEnum, IsInt, IsNotEmpty, IsOptional, Min } from 'class-validator';
import { REFUND_REQUEST_STATUS } from 'src/utils/types';

export class CreateRefundRequestDto {
  @IsOptional()
  order_product_id: number;

  @IsOptional()
  comment: string;

  @IsOptional()
  vendor_remark?: string;

  @IsEnum(REFUND_REQUEST_STATUS)
  @IsOptional()
  status?: REFUND_REQUEST_STATUS;

  @IsOptional()
  vendor_id?: number;

  @IsOptional()
  user_id?: number;

  @IsOptional()
  page?: number;

  @IsOptional()
  limit?: number;

  @IsOptional()
  name?: string;

  @IsOptional()
  sub_admin_id?: number;
}
