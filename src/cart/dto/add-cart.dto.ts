import { IsInt, IsOptional, IsString, MaxLength, Min } from "class-validator";

export class AddCartDto {
  @IsString()
  @IsOptional()
  guest_id?: string;

  @IsString()
  @IsOptional()
  guest_token?: string;

  @IsInt()
  @IsOptional()
  user_id?: number;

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
