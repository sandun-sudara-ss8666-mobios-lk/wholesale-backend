import { IsString, IsNotEmpty, IsOptional, IsInt, IsArray } from 'class-validator';

export class UpdateShopDto {
  @IsString()
  @IsOptional()
  display_currency?: string;

  @IsInt()
  @IsNotEmpty()
  id: number;

  @IsString()
  @IsOptional()
  name: string;

  @IsString()
  @IsOptional()
  address_line1: string;

  @IsString()
  @IsOptional()
  address_line2: string;

  @IsString()
  @IsOptional()
  city: string;

  @IsString()
  @IsOptional()
  district: string;

  @IsOptional()
  zip_code: string;

  @IsString()
  @IsOptional()
  contact: string;

  @IsString()
  @IsOptional()
  contact2: string;

  @IsString()
  @IsOptional()
  whatsapp_number: string;

  @IsString()
  @IsOptional()
  about_us?: string;

  @IsString()
  @IsOptional()
  contact_us?: string;

  @IsString()
  @IsOptional()
  branch_network?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  image?: string; // Optional field

  @IsString()
  @IsOptional()
  cover_image?: string;

  @IsOptional()
  website?: string;

  @IsOptional()
  business_type?: string;

  @IsOptional()
  br_number?: string;

  @IsOptional()
  search_tag: string[];

  @IsOptional()
  @IsArray()
  delivery_districts: number[];

  @IsOptional()
  slug?: string;
}
