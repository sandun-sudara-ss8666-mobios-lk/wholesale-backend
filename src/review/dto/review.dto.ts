import { IsArray, IsNumber, IsOptional, IsString } from 'class-validator';

export class ReviewDto {
  @IsOptional()
  @IsNumber()
  id?: number;

  @IsString()
  @IsOptional()
  product_id: string;

  @IsNumber()
  @IsOptional()
  user_id: number;

  @IsNumber()
  @IsOptional()
  rating: number;

  @IsString()
  @IsOptional()
  review_description: string;

  @IsArray()
  @IsOptional()
  images?: string[];
}
