import {IsNotEmpty, IsOptional} from "class-validator";
import { CreateBillingAddressDto } from "../../billing-address/dto/create-billing-address.dto";
import { CreateShippingAddressDto } from "../../shipping-address/dto/create-shipping-address.dto";
import { ProductDataDto } from "./product-data.dto";
import {VendorDataDto} from "./vendor-data.dto";

export class CreateQuotationRequestDto {


    user_id: number;
    vendor_id: number;
    quotation_request_id: number;
    quotation_request_product_id: number;
    price: number;
    qty: number;
    guest_id: string;
    quotation_request_type: string;
    status: string;
    date_to: string;
    date_from: string;
    shop_id: number;
    @IsOptional()
    end_date: string;
    @IsOptional()
    is_tax_included: string;
    @IsOptional()
    quotation_validity_period: string;
    @IsOptional()
    payment_method: string[];
    @IsOptional()
    shipping_method: string[];
    @IsOptional()
    vendorList: VendorDataDto[];
    @IsOptional()
    name?: string;
    @IsOptional()
    sub_admin_id?: number;

    is_vendor: string;
    comment: string;
    documents: string[];

    limit:number;
    page:number;



}
