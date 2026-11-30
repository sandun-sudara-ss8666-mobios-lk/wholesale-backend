/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
import { ProductDataDto } from './product-data.dto';
import { IsArray, IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { CreateBillingAddressDto } from '../../billing-address/dto/create-billing-address.dto';
import { CreateShippingAddressDto } from '../../shipping-address/dto/create-shipping-address.dto';
import { CHECKOUT_SOURCE, PAYMENT_METHOD } from 'src/utils/types';

export class CreateOrderDto {
  @IsOptional()
  @IsString()
  shop_slug?: string;

  @IsOptional()
  @IsString()
  quote_token?: string;
  // ── User / Guest Identifiers ─────────────────────────────────────────────
  @IsOptional()
  user_id?: number;

  @IsOptional()
  @IsString()
  guest_id?: string;

  // ── Legacy / Admin filtering fields ──────────────────────────────────────
  @IsOptional()
  order_id?: number;

  @IsOptional()
  order_type?: string;

  @IsOptional()
  status?: string;

  @IsOptional()
  date_to?: string;

  @IsOptional()
  date_from?: string;

  @IsOptional()
  shop_id?: number;

  @IsOptional()
  vendor_id?: number;

  @IsOptional()
  limit?: number;

  @IsOptional()
  page?: number;

  @IsOptional()
  name?: string;

  @IsOptional()
  @IsString()
  search_term?: string;

  @IsOptional()
  sub_admin_id?: number;

  // ── Core Order Fields (Unified for both User & Guest) ────────────────────
  @IsOptional()
  shipping_method?: string; // 'DELIVERY' or 'PICK_UP'

  @IsOptional()
  payment_method?: PAYMENT_METHOD;

  @IsOptional()
  @IsString()
  return_url_base?: string;

  @IsOptional()
  shipping?: CreateShippingAddressDto;

  @IsOptional()
  billing?: CreateBillingAddressDto;

  @IsOptional()
  @IsString()
  is_address_save?: string; // 'Y' or 'N' (saves to user_addresses for user, or Guests table for guest)

  @IsOptional()
  @IsString()
  is_default_address?: string;

  // ── Checkout Source & Item Selection ─────────────────────────────────────
  /** CART = remove ordered product[] items from cart; BUY_NOW = order product[] directly */
  @IsOptional()
  @IsEnum(CHECKOUT_SOURCE)
  checkout_source?: CHECKOUT_SOURCE;

  /** Product items array used for both BUY_NOW and CART checkout */
  @IsOptional()
  @IsArray()
  product?: ProductDataDto[];

  /** If true, backend creates or activates a user account for the guest */
  @IsOptional()
  @IsBoolean()
  create_account?: boolean;

  /** Single-use offer code applied during checkout */
  @IsOptional()
  @IsString()
  offer_code?: string;
}
