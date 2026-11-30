import { IsString } from "class-validator";

export class CreateProductSpecificationDto {
  @IsString()
  name: string;

  @IsString()
  value: string;
}
