import { IsNumber, IsOptional, IsString } from "class-validator";

export class GetReviewDto {
    @IsOptional()
    @IsNumber()
    user_id?: number;
  
    @IsOptional()
    @IsString()
    product_id?: string;

    @IsOptional()
    vendor_id?: number;

    @IsOptional()
    name?: string;
  }