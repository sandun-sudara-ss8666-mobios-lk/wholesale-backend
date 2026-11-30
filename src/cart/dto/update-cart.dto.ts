import { IsInt, IsString, MaxLength, Min } from "class-validator";

export class UpdateCartDto  {
  @IsString()
  @MaxLength(255)
  guest_id: string;

  @IsString()
  @MaxLength(255)
  product_id: string;

  @IsString()
  @MaxLength(255)
  variation_id: string;

  @IsInt()
  @Min(1)
  qty: number;
}
