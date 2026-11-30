/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
import { IsNotEmpty, IsOptional, IsNumber, IsString, IsBoolean } from 'class-validator';
import {VariationDto} from "./variation.dto";
import {AttributeDto} from "./attribute.dto";
import {Shop} from "../../shop/entities/shop.entity";
import {IsEntityExist} from "../../common/helpers/common.helper";
import { CreateProductSpecificationDto } from 'src/product_specification/dto/create-product_specification.dto';
import {Column} from "typeorm";
import { BOOLEAN_TYPE } from 'src/utils/types';

export class CreateProductDto {
  @IsOptional()
  @IsString()
  price_currency?: string | null;

  // @IsEntityExist(Shop, { message: 'Shop does not exist' })
  // @IsNotEmpty()
  shop_id: number;

  @IsOptional()
  id: string;

  @IsOptional()
  product_id: string;

  @IsNotEmpty()
  product_type_id: number;

  @IsNotEmpty()
  category_id: number;

  @IsOptional()
  @IsNotEmpty()
  sub_category_id: number;


  @IsOptional()
  sub_sub_category_id: number;

  @IsOptional()
  sub_sub_sub_category_id: number;

  @IsOptional()
  brand_id: number;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsString()
  description: string;

  @IsString()
  short_description: string;

  @IsOptional()
  @IsString()
  sku?: string;

  @IsOptional()
  @IsString()
  unit: string;

  @IsOptional()
  search_tag: string[];

  @IsOptional()
  @IsString()
  category_ids?: string;

  @IsOptional()
  @IsNumber()
  min_qty?: number;

  @IsOptional()
  @IsNumber()
  qty?: number;

  @IsOptional()
  refundable?: boolean;

  @IsOptional()
  @IsString()
  thumbnail?: string;

  @IsOptional()
  @IsString()
  thumbnail_storage_type?: string;

  @IsOptional()
  @IsString()
  is_featured?: string;

  @IsOptional()
  @IsString()
  flash_deal?: string;

  @IsOptional()
  @IsString()
  video_provider?: string;

  @IsOptional()
  @IsString()
  video_url?: string;

  @IsOptional()
  @IsString()
  colors?: string;

  @IsOptional()
  @IsNumber()
  variant_product?: number;

  @IsOptional()
  @IsString()
  attributes?: string;

  @IsOptional()
  @IsString()
  choice_options?: string;

  @IsOptional()
  @IsString()
  variation?: string;

  @IsOptional()
  @IsString()
  digital_product_file_types?: string;

  @IsOptional()
  @IsString()
  digital_product_extensions?: string;

  @IsOptional()
  @IsNumber()
  published?: number;

  @IsNotEmpty()
  @IsNumber()
  unit_price: number;

  @IsOptional()
  @IsNumber()
  shipping_days: number;

  @IsOptional()
  @IsString()
  tax?: number;

  @IsOptional()
  @IsString()
  tax_type?: string;

  @IsOptional()
  @IsString()
  tax_model?: string;

  @IsOptional()
  @IsString()
  discount?: number;

  @IsOptional()
  @IsString()
  discount_type?: string;

  @IsOptional()
  @IsNumber()
  current_stock?: number;

  @IsOptional()
  @IsNumber()
  minimum_order_qty?: number;

  @IsOptional()
  @IsString()
  details?: string;

  @IsOptional()
  free_shipping?: boolean;

  @IsOptional()
  @IsString()
  attachment?: string;

  @IsOptional()
  @IsString()
  meta_title?: string;

  @IsOptional()
  @IsString()
  meta_description?: string;

  @IsOptional()
  @IsString()
  meta_image?: string;

  @IsOptional()
  @IsNumber()
  request_status?: number;

  @IsOptional()
  @IsString()
  denied_note?: string;

  @IsOptional()
  @IsNumber()
  shipping_cost?: number;

  @IsOptional()
  multiply_qty?: boolean;

  @IsOptional()
  is_quotation_enabled?: boolean;

  @IsOptional()
  is_show_stock?: boolean;

  @IsOptional()
  is_buy_enabled?: boolean;

  @IsOptional()
  is_shipping_available: boolean;

  @IsOptional()
  is_pickup_available: boolean;

  @IsOptional()
  @IsBoolean()
  is_processing_fee?: boolean;

  @IsOptional()
  @IsNumber()
  processing_fee?: number;

  @IsOptional()
  @IsNumber()
  temp_shipping_cost?: number;

  @IsOptional()
  @IsNumber()
  is_shipping_cost_updated?: number;

  @IsOptional()
  is_admin: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  vendor_bundle_id?: number;

  @IsOptional()
  badge_label?: string;

  @IsOptional()
  is_new_product: BOOLEAN_TYPE;

  @IsOptional()
  is_stock_clearance: BOOLEAN_TYPE;



  @IsOptional()
  combinations: VariationDto[]

  @IsOptional()
  attributeValues: AttributeDto[]

  @IsOptional()
  product_images: string[]

  @IsOptional()
  specifications: CreateProductSpecificationDto[];
}
