import {Controller, Get, Post, Body, Patch, Param, Delete, Req, HttpStatus, UseGuards} from '@nestjs/common';
import { ShopService } from './shop.service';
import { CreateShopDto } from './dto/create-shop.dto';
import { UpdateShopDto } from './dto/update-shop.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { ApiKeyGuard } from 'src/auth/guards/api-key.guard';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

@Controller('shop')
export class ShopController {
  constructor(private readonly shopService: ShopService) {}

  @Post('update') // POST method to update shop
  @UseGuards(UnifiedRolesGuard)
  @Roles('admin', 'vendor')
  async updateShop(@Body() updateShopDto: UpdateShopDto, @Req() req: any) {
    try {
      const payload = await this.shopService.updateShop(updateShopDto, req.user);
      return handleApiResponse(
        'Shop updated successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      if (error.getStatus) throw error;
      console.log(error);
      return handleApiResponse(
        'Failed to Shop updated',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(ApiKeyGuard)
  @Post('validate-slug')
  async validateSlug(@Body('slug') slug: string) {
    try {
      const payload = await this.shopService.validateSlug(slug);
      return handleApiResponse(
        'Domain validation successful',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        error.message || 'Failed to validate domain',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createShopDto: CreateShopDto) {
    return this.shopService.create(createShopDto);
  }

  @Get()
  findAll() {
    return this.shopService.findAll();
  }

  @Post('list')
  async listProduct(
    @Req() req: any,
    @Body() productDto: CreateShopDto,
  ): Promise<any> {
    try {
      const payload = await this.shopService.listShop(productDto);
      return handleApiResponse(
        'Products list successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error creating category:', error);
      return handleApiResponse(
        'Failed to list products',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('banners-by-category')
  async getShopBanners(
    @Body('category_id') category_id: number,
    @Body('page') page: number,
    @Body('limit') limit: number,
  ): Promise<any> {
    try {
      const payload = await this.shopService.getShopBannersByCategory(category_id, page, limit);
      return handleApiResponse(
        'Shop banners by category retrieved successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error fetching banners', error);
      return handleApiResponse(
        'Faild to fetch banners',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.shopService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateShopDto: UpdateShopDto) {
    return this.shopService.update(+id, updateShopDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.shopService.remove(+id);
  }
}
