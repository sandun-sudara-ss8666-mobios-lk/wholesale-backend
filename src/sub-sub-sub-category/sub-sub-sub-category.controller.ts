import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import {
  Controller,
  Post,
  Body,
  HttpStatus,
  UseGuards,
  Res,
} from '@nestjs/common';
import { SubSubSubCategoryService } from './sub-sub-sub-category.service';
import { SubSubSubCategoryDto } from './dto/sub-sub-sub-category.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { GenericFilter } from 'src/utils/generic.filter';
import { AdminJwtGuard } from 'src/auth/guards/admin-jwt.guard';

@Controller('sub-sub-sub-category')
export class SubSubSubCategoryController {
  constructor(private readonly subSubSubCategoryService: SubSubSubCategoryService) {}

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('create')
  async createSubSubSubCategory(@Body() subSubSubCategoryDto: SubSubSubCategoryDto) {
    try {
      const payload =
        await this.subSubSubCategoryService.createSubSubSubCategory(
          subSubSubCategoryDto,
        );
      return handleApiResponse(
        'Sub sub sub category created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to create sub sub sub category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @Post('paginated-list')
  async getPaginatedAllSubSubSubCategories(@Body() query: GenericFilter) {
    try {
      const payload =
        await this.subSubSubCategoryService.getPaginatedAllSubSubSubCategories(query);
      return handleApiResponse(
        'Sub sub sub category list retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to retrieve sub sub sub category list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('export')
  async exportSubSubSubCategoriesToExcel(
    @Body() query: GenericFilter,
    @Res() res: any,
  ) {
    try {
      const payload =
        await this.subSubSubCategoryService.exportSubSubSubCategoriesToExcel(query, res);
      return handleApiResponse(
        'Sub sub sub categories exported successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to export sub sub sub categories',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('delete')
  async deleteSubSubSubCategory(@Body('id') id: number) {
    try {
      const payload =
        await this.subSubSubCategoryService.deleteSubSubSubCategory(id);
      return handleApiResponse(
        'Sub sub sub category deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to delete sub sub sub category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('update')
  async updateSubSubSubCategory(
    @Body('id') id: number,
    @Body() subSubSubCategoryDto: SubSubSubCategoryDto,
  ) {
    try {
      const payload = await this.subSubSubCategoryService.updateSubSubSubCategory(
        id,
        subSubSubCategoryDto,
      );
      return handleApiResponse(
        'Sub sub sub category updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to update sub sub sub category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('list')
  async getSubSubSubCategoriesBySubSubCategoryId(
    @Body('sub_sub_category_id') sub_sub_category_id: number,
    @Body('vendor_id') vendor_id: number,
  ) {
    try {
      const payload =
        await this.subSubSubCategoryService.getSubSubSubCategoriesBySubSubCategoryId(
          sub_sub_category_id,
          vendor_id,
        );
      return handleApiResponse(
        'Sub-sub-sub-categories retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to retrieve sub-sub-sub-categories',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
}