import { Body, Controller, Post, Delete, HttpStatus, UseGuards } from '@nestjs/common';
import { AdminBannerService } from './admin-banner.service';
import { AdminBannerDto } from './dto/admin-banner.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { Public } from 'src/auth/decorators/public.decorator';
import { BOOLEAN_TYPE } from 'src/utils/types';

@Controller('admin-banner')
@UseGuards(UnifiedRolesGuard)
export class AdminBannerController {
  constructor(private readonly adminBannerService: AdminBannerService) {}

  @Post('add')
  @Roles('admin')
  async createAdminBanner(@Body() adminBannerDto: AdminBannerDto) {
    try {
      const payload =
        await this.adminBannerService.createAdminBanner(adminBannerDto);
      return handleApiResponse(
        'Admin banner created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to create admin banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('update')
  @Roles('admin')
  async updateAdminBanner(@Body() adminBannerDto: AdminBannerDto) {
    try {
      const payload =
        await this.adminBannerService.updateAdminBanner(adminBannerDto);
      return handleApiResponse(
        'Admin banner updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to update admin banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('delete')
  @Roles('admin')
  async deleteAdminBanner(@Body('id') id: number) {
    try {
      const payload = await this.adminBannerService.deleteAdminBanner(id);
      return handleApiResponse(
        'Admin banner deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to delete admin banner',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('list')
  @Public()
  async getAdminBanners(
    @Body('is_active') is_active: BOOLEAN_TYPE,
  ) {
    try {
      const payload = await this.adminBannerService.getAdminBanners(is_active);
      return handleApiResponse(
        'Admin banners retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to retrieve admin banners',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
}
