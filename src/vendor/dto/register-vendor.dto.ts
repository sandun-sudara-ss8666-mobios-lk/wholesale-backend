import { Type } from 'class-transformer';
import {
  IsString,
  IsEmail,
  IsNotEmpty,
  Length,
  IsOptional,
  IsBoolean,
  IsNumber,
  Min,
  Max,
  IsEnum,
  ValidateNested,
  Matches,
} from 'class-validator';
import { BannerDto } from 'src/shop-banner/dto/banner.dto';
import { EXTERNAL_TYPE, STATUS } from 'src/utils/types';

export class RegisterVendorDto {

  @IsOptional()
  @IsBoolean()
  applyDefaultShopSetup?: boolean;

  @IsOptional()
  f_name: string;

  @IsOptional()
  l_name: string;

  @IsEmail()
  @IsOptional()
  email: string;

  @IsOptional()
  description: string;

  @IsOptional()
  phone: string;

  @IsOptional()
  image: string;

  @IsOptional()
  cover_image: string;

  @IsOptional()
  password: string;

  @IsOptional()
  @IsEnum(STATUS)
  status: STATUS;

  @IsOptional()
  person_designation: string;

  @IsOptional()
  is_admin: string;

  // Shop fields
  @IsOptional()
  shop_name: string;

  @IsOptional()
  address_line1: string;

  @IsOptional()
  address_line2: string;

  @IsOptional()
  city: string;

  @IsOptional()
  district: string;

  @IsOptional()
  zip_code: string;

  @IsOptional()
  shop_contact: string;

  @IsOptional()
  shop_contact2: string;

  @IsOptional()
  whatsapp_number: string;

  @IsOptional()
  shop_image: string;

  @IsOptional()
  vendor_bundle_id: number;

  @IsOptional()
  rating: number;

  @IsOptional()
  sub_admin_id: number;

  @IsOptional()
  website: string;

  @IsOptional()
  business_type: string;

  @IsOptional()
  br_number: string;

  @IsOptional()
  search_tag: string[];

  @ValidateNested({ each: true })
  @Type(() => BannerDto)
  shop_banners: BannerDto[];

  @IsOptional()
  slug?: string;

  // Contact person
  @IsOptional()
  contact_person_f_name?: string;

  @IsOptional()
  contact_person_l_name?: string;

  @IsOptional()
  contact_person_designation?: string;

  @IsOptional()
  contact_person_email?: string;

  @IsOptional()
  contact_person_phone1?: string;

  @IsOptional()
  contact_person_phone2?: string;

  @IsOptional()
  @IsEnum(['Y', 'N'])
  is_need_to_store?: 'Y' | 'N';

  @IsOptional()
  @IsNumber()
  externalRefId?: number;

  @IsOptional()
  @IsNumber()
  subscription_plan_id?: number;

  @IsOptional()
  @IsEnum(EXTERNAL_TYPE)
  externalType?: EXTERNAL_TYPE;
}
