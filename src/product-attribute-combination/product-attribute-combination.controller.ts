import { UseGuards } from '@nestjs/common';
import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { ProductAttributeCombinationService } from './product-attribute-combination.service';
import { CreateProductAttributeCombinationDto } from './dto/create-product-attribute-combination.dto';
import { UpdateProductAttributeCombinationDto } from './dto/update-product-attribute-combination.dto';

@UseGuards(WholesaleManagementGuard)
@Controller('product-attribute-combination')
export class ProductAttributeCombinationController {
  constructor(private readonly productAttributeCombinationService: ProductAttributeCombinationService) {}

  @Post()
  create(@Body() createProductAttributeCombinationDto: CreateProductAttributeCombinationDto) {
    return this.productAttributeCombinationService.create(createProductAttributeCombinationDto);
  }

  @Get()
  findAll() {
    return this.productAttributeCombinationService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productAttributeCombinationService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateProductAttributeCombinationDto: UpdateProductAttributeCombinationDto) {
    return this.productAttributeCombinationService.update(+id, updateProductAttributeCombinationDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.productAttributeCombinationService.remove(+id);
  }
}
