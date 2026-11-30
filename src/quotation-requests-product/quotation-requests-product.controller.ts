import { UseGuards } from '@nestjs/common';
import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { QuotationRequestsProductService } from './quotation-requests-product.service';
import { CreateQuotationRequestsProductDto } from './dto/create-quotation-requests-product.dto';
import { UpdateQuotationRequestsProductDto } from './dto/update-quotation-requests-product.dto';

@UseGuards(WholesaleManagementGuard)
@Controller('quotation-requests-product')
export class QuotationRequestsProductController {
  constructor(private readonly quotationRequestsProductService: QuotationRequestsProductService) {}

  @Post()
  create(@Body() createQuotationRequestsProductDto: CreateQuotationRequestsProductDto) {
    return this.quotationRequestsProductService.create(createQuotationRequestsProductDto);
  }

  @Get()
  findAll() {
    return this.quotationRequestsProductService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.quotationRequestsProductService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateQuotationRequestsProductDto: UpdateQuotationRequestsProductDto) {
    return this.quotationRequestsProductService.update(+id, updateQuotationRequestsProductDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.quotationRequestsProductService.remove(+id);
  }
}
