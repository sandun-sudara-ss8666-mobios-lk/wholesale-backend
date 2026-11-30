import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class QuotationDto {
  @IsString()
  @IsOptional()
  guest_id: string;

  @IsInt()
  @IsOptional()
  user_id: number;

  @IsString()
  @IsOptional()
  product_id: string;

  @IsOptional()
  variation_id: number;

  @IsInt()
  @IsOptional()
  @Min(1)
  qty: number;
}
