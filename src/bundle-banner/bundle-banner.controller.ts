import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { BundleBannerService } from './bundle-banner.service';
import { CreateBundleBannerDto } from './dto/create-bundle-banner.dto';
import { UpdateBundleBannerDto } from './dto/update-bundle-banner.dto';

@Controller('bundle-banner')
export class BundleBannerController {
  constructor(private readonly bundleBannerService: BundleBannerService) {}

  @Post()
  create(@Body() createBundleBannerDto: CreateBundleBannerDto) {
    return this.bundleBannerService.create(createBundleBannerDto);
  }

  @Get()
  findAll() {
    return this.bundleBannerService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bundleBannerService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBundleBannerDto: UpdateBundleBannerDto) {
    return this.bundleBannerService.update(+id, updateBundleBannerDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.bundleBannerService.remove(+id);
  }
}
