import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { BundlePackageVendorService } from './bundle-package-vendor.service';
import { CreateBundlePackageVendorDto } from './dto/create-bundle-package-vendor.dto';
import { UpdateBundlePackageVendorDto } from './dto/update-bundle-package-vendor.dto';

@Controller('bundle-package-vendor')
export class BundlePackageVendorController {
  constructor(private readonly bundlePackageVendorService: BundlePackageVendorService) {}

  @Post()
  create(@Body() createBundlePackageVendorDto: CreateBundlePackageVendorDto) {
    return this.bundlePackageVendorService.create(createBundlePackageVendorDto);
  }

  @Get()
  findAll() {
    return this.bundlePackageVendorService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bundlePackageVendorService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBundlePackageVendorDto: UpdateBundlePackageVendorDto) {
    return this.bundlePackageVendorService.update(+id, updateBundlePackageVendorDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.bundlePackageVendorService.remove(+id);
  }
}
