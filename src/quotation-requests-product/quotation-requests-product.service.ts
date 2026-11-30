import { Injectable } from '@nestjs/common';
import { CreateQuotationRequestsProductDto } from './dto/create-quotation-requests-product.dto';
import { UpdateQuotationRequestsProductDto } from './dto/update-quotation-requests-product.dto';

@Injectable()
export class QuotationRequestsProductService {
  create(createQuotationRequestsProductDto: CreateQuotationRequestsProductDto) {
    return 'This action adds a new quotationRequestsProduct';
  }

  findAll() {
    return `This action returns all quotationRequestsProduct`;
  }

  findOne(id: number) {
    return `This action returns a #${id} quotationRequestsProduct`;
  }

  update(id: number, updateQuotationRequestsProductDto: UpdateQuotationRequestsProductDto) {
    return `This action updates a #${id} quotationRequestsProduct`;
  }

  remove(id: number) {
    return `This action removes a #${id} quotationRequestsProduct`;
  }
}
