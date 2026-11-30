import { UseGuards } from '@nestjs/common';
import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { BundleProductService } from './bundle-product.service';
import { CreateBundleProductDto } from './dto/create-bundle-product.dto';
import { UpdateBundleProductDto } from './dto/update-bundle-product.dto';

@UseGuards(WholesaleManagementGuard)
@Controller('bundle-product')
export class BundleProductController {
  constructor(private readonly bundleProductService: BundleProductService) {}

  @Post()
  create(@Body() createBundleProductDto: CreateBundleProductDto) {
    return this.bundleProductService.create(createBundleProductDto);
  }

  @Get()
  findAll() {
    return this.bundleProductService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bundleProductService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBundleProductDto: UpdateBundleProductDto) {
    return this.bundleProductService.update(+id, updateBundleProductDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.bundleProductService.remove(+id);
  }
}
