import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateWishListDto {
  @IsString()
  @IsOptional()
  guest_id: string;

  @IsNumber()
  @IsOptional()
  user_id: number;

  @IsString()
  @IsOptional()
  product_id: string;

  @IsOptional()
  variation_id: number;
}
