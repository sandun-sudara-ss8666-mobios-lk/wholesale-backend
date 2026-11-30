import { PartialType } from '@nestjs/mapped-types';
import { CreateVendorDto } from './create-vendor.dto';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { STATUS } from '../../utils/types';

export class VendorDto {
  @IsOptional()
  status: STATUS;

  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  shop_name?: string; 

  @IsString()
  @IsOptional()
  city?: string;

  @IsOptional()
  district?: string[];

  @IsNotEmpty()
  @IsOptional()
  page: number;

  @IsNotEmpty()
  @IsOptional()
  limit: number;

  @IsOptional()
  rating: number;

  @IsOptional()
  category_id: number;

  @IsOptional()
  sort_by: string;

  @IsOptional()
  first_letter: string;

  @IsOptional()
  sub_admin_id: number;

  @IsOptional()
  payment_status: string;
}
