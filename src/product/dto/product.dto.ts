/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
import { IsNotEmpty, IsOptional, IsNumber, IsString, IsBoolean } from 'class-validator';
import {VariationDto} from "./variation.dto";
import {AttributeDto} from "./attribute.dto";

export class ProductDto {

  @IsOptional()
  shop_id: number;

  @IsOptional()
  @IsBoolean()
  storefront?: boolean;

  @IsOptional()
  is_admin: string;
  @IsOptional()
  user_id: number;
  @IsOptional()
  status: string;
  @IsOptional()
  vendor_id: number;
  @IsOptional()
  product_type_id: number;
  @IsOptional()
  category_id: number;
  @IsOptional()
  sub_category_id: number;
  @IsOptional()
  sub_sub_sub_category_id: number;
  @IsOptional()
  brand_id: number;

  @IsOptional()
  startPrice: number;

  @IsOptional()
  endPrice: number;

  @IsOptional()
  product_id: string;
  @IsOptional()
  sub_sub_category_id: number;
  @IsOptional()
  name: string;
  @IsOptional()
  type: string;
  @IsOptional()
  sort_by: string;
  @IsOptional()
  is_approved: string;

  @IsOptional()
  is_free_delivery: boolean;

  @IsOptional()
  is_shipping_available: boolean;

  @IsOptional()
  is_pickup_available: boolean;

  @IsOptional()
  @IsBoolean()
  is_processing_fee?: boolean;

  @IsOptional()
  sub_admin_id: number;

  @IsOptional()
  product_type: string;

  @IsOptional()
  district: string;

  @IsOptional()
  page: number;

  @IsOptional()
  limit: number;

  @IsOptional()
  shuffle_seed?: string; 

}
