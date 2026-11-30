/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {
  Body,
  Controller,
  Delete,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { Public } from 'src/auth/decorators/public.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { ShopBannerDto } from './dto/shop-banner.dto';
import { ShopBannerService } from './shop-banner.service';
import { BannerDto } from './dto/banner.dto';
import { IS_APPROVED_METHOD } from 'src/utils/types';

@Controller('shop-banner')
export class ShopBannerController {
  constructor(private readonly shopBannerService: ShopBannerService) {}

  @Public()
  @Post('add')
  async createShopBanners(@Body() shopBannerDto: ShopBannerDto) {
    try {
      const payload =
        await this.shopBannerService.createShopBanners(shopBannerDto);
      return handleApiResponse(
        'Shop banners created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to create shop banners',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('update')
  async updateShopBanner(@Body() banner: BannerDto) {
    try {
      const payload = await this.shopBannerService.updateShopBanner(banner);
      return handleApiResponse(
        'Shop banner updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to update shop banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('status/update')
  async updateIsActive(@Body('id') id: number, @Body('is_active') is_active: boolean): Promise<any> {
    try {
      const payload = await this.shopBannerService.updateIsActive(id, is_active);
      return handleApiResponse(
        'Shop banner status updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to update status of shop banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('approval')
  async bannerApproval(
    @Body('banner_id') id: number,
    @Body('is_approved') is_approved: IS_APPROVED_METHOD
  ): Promise<any> {
    try {
      const payload = await this.shopBannerService.bannerApproval(id, is_approved);
      return handleApiResponse(
        'Shop banner approval updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error approval banner:', error);
      return handleApiResponse(
        'Failed to update approval of shop banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('delete')
  async deleteShopBanner(@Body('id') id: number) {
    try {
      const payload = await this.shopBannerService.deleteShopBanner(id);
      return handleApiResponse(
        'Shop banner deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to delete shop banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('list')
  async getBannersByShopId(
    @Body('shop_id') shop_id: number,
    @Body('vendor_id') vendor_id: number,
    @Body('sub_admin_id') sub_admin_id: number,
    @Body('page') page: number,
    @Body('limit') limit: number,
    @Body('name') name: string,
    @Body('is_active') is_active: boolean,
    @Body('is_approved') is_approved: IS_APPROVED_METHOD,
    @Body('type') type?: string,
  ) {
    try {
      const payload = await this.shopBannerService.getBannersByShopId(
        shop_id,
        vendor_id,
        sub_admin_id,
        page,
        limit,
        name,
        is_active,
        is_approved,
        type,
      );
      return handleApiResponse(
        'Shop banners retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to retrieve shop banners',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
}
