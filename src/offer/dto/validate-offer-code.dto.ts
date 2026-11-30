import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class OfferCartItemDto {
  @IsString()
  @IsNotEmpty()
  product_id: string;

  @IsNumber()
  @Min(1)
  qty: number;

  @IsOptional()
  @IsNumber()
  variation_id?: number;
}

export class ValidateOfferCodeDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OfferCartItemDto)
  items: OfferCartItemDto[];
}
