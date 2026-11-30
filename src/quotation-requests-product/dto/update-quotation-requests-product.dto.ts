import { PartialType } from '@nestjs/mapped-types';
import { CreateQuotationRequestsProductDto } from './create-quotation-requests-product.dto';

export class UpdateQuotationRequestsProductDto extends PartialType(CreateQuotationRequestsProductDto) {}
