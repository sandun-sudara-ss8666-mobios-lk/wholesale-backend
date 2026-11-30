import { Body, Controller, HttpStatus, Post } from '@nestjs/common';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { CategoryBannerService } from './category-banner.service';
import { GetCategoryBannerDto } from './dto/get-category-banner.dto';
import { CategoryBannerDto } from './dto/category-banner.dto';
import { UpdateCategoryBannerDto } from './dto/update-category-banner.dto';

@Controller('category-banner')
export class CategoryBannerController {
  constructor(private readonly categoryBannerService: CategoryBannerService) {}

  @Post('create')
  async createCategoryBanners(@Body() bannersDto: CategoryBannerDto[]) {
    try {
      const payload =
        await this.categoryBannerService.createCategoryBanners(bannersDto);

      return handleApiResponse(
        'Category banners created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error creating banners:', error);
      return handleApiResponse(
        'Failed to create banners',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('list')
  async getListWithParentBanners(
    @Body() getBannerDto: GetCategoryBannerDto,
  ) {
    try {
      const payload =
        await this.categoryBannerService.getListWithParentBanners(
          getBannerDto,
        );

      return handleApiResponse(
        'Category banners retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error retrieving banners:', error);
      return handleApiResponse(
        'Failed to retrieve banners',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('list/wihtout-parents')
  async getPaginatedCategoryBanners(
    @Body() getBannerDto: GetCategoryBannerDto,
  ) {
    try {
      const payload =
        await this.categoryBannerService.getPaginatedCategoryBanners(
          getBannerDto,
        );

      return handleApiResponse(
        'Category banners retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error retrieving banners:', error);
      return handleApiResponse(
        'Failed to retrieve banners',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('status/change')
  async updateCategoryBannerStatus(
    @Body('id') id: number,
    @Body('is_active') is_active: boolean,
  ) {
    try {
      const payload =
        await this.categoryBannerService.updateCategoryBannerStatus(
          id,
          is_active,
        );

      return handleApiResponse(
        'Category banner status changed successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error change status of banner:', error);
      return handleApiResponse(
        'Failed to change status of banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('update')
  async updateCategoryBanner(
    @Body('banner_id') banner_id: number,
    @Body() updateDto: UpdateCategoryBannerDto,
  ) {
    try {
      const payload = await this.categoryBannerService.updateCategoryBanner(
        banner_id,
        updateDto,
      );

      return handleApiResponse(
        'Category banner updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating banner:', error);
      return handleApiResponse(
        'Failed to update banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('delete')
  async deleteCategoryBanner(@Body('banner_id') banner_id: number) {
    try {
      const payload = await this.categoryBannerService.deleteCategoryBanner(banner_id);

      return handleApiResponse(
        'Category banner deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error deleting banner:', error);
      return handleApiResponse(
        'Failed to delete banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
}
