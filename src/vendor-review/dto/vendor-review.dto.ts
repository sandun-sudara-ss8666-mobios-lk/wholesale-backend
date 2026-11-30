import { IsArray, IsNumber, IsOptional, IsString } from 'class-validator';

export class VendorReviewDto {
  @IsOptional()
  @IsNumber()
  id?: number;

  @IsNumber()
  @IsOptional()
  vendor_id: number;

  @IsNumber()
  @IsOptional()
  user_id: number;

  @IsNumber()
  @IsOptional()
  rating: number;

  @IsString()
  @IsOptional()
  review_description: string;
}
