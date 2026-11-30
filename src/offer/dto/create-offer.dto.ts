import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';
import { DISCOUNTMETHOD } from 'src/utils/types';

export class CreateOfferDto {
  @IsOptional()
  @IsNumber()
  vendor_id?: number;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(DISCOUNTMETHOD)
  discount_type: DISCOUNTMETHOD;

  @IsNumber()
  @Min(0)
  discount_value: number;

  @IsOptional()
  @IsNumber()
  priority?: number;

  @IsOptional()
  @IsString()
  slice_label?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  win_weight?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  min_order_amount?: number;

  @IsOptional()
  @ValidateIf((o) => typeof o.start_date === 'string' && o.start_date.trim() !== '')
  @IsDateString()
  start_date?: string;

  @IsOptional()
  @ValidateIf((o) => typeof o.end_date === 'string' && o.end_date.trim() !== '')
  @IsDateString()
  end_date?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
