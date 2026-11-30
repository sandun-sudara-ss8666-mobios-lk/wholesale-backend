import {IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min} from "class-validator";
import {ProductDataDto} from "./product-data.dto";

export class VendorDataDto {

  @IsNotEmpty()
  vendor_id: number;
  @IsString()

  @IsOptional()
  product: ProductDataDto[];
}
