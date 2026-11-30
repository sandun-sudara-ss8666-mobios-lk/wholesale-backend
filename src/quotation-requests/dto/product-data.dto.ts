import {IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min} from "class-validator";

export class ProductDataDto {
  @IsString()
  @IsNotEmpty()
  product_id: string;

  @IsString()
  @IsNotEmpty()
  vendor_id: string;

  @IsInt()
  @IsOptional()
  variation_id: number;

  @IsInt()
  @IsOptional()
  @Min(1)
  qty: number;

  @IsNotEmpty()
  comment: string;

  documents: string[];
}
