import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {
  Body,
  Controller,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AdminJwtGuard } from 'src/auth/guards/admin-jwt.guard';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { CategoryService } from './category.service';
import { CategoryDto } from './dto/category.dto';
import { GenericFilter } from 'src/utils/generic.filter';
import { Public } from 'src/auth/decorators/public.decorator';

@Controller('categories')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('create')
  async createCateory(@Body() categoryDto: CategoryDto) {
    try {
      const payload = await this.categoryService.createCateory(categoryDto);
      return handleApiResponse(
        'Category created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error creating category:', error);
      return handleApiResponse(
        'Failed to create category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  // New Update Endpoint
  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('update')
  async updateCategory(
    @Body('id') id: number,
    @Body() categoryDto: CategoryDto,
  ) {
    try {
      const payload = await this.categoryService.updateCategory(
        id,
        categoryDto,
      );
      return handleApiResponse(
        'Category updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating category:', error);
      return handleApiResponse(
        'Failed to update category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('delete')
  async deleteCategory(@Body('id') id: number) {
    try {
      const payload = await this.categoryService.deleteCategory(id);
      return handleApiResponse(
        'Category deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error deleting category:', error);
      return handleApiResponse(
        'Failed to delete category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('list')
  async getCategories(
    @Body('vendor_id') id: number,
    @Body('name') name: string,
    @Body('district') district: string[],
  ) {
    try {
      const payload = await this.categoryService.getCategoryList(id, name, district);
      return handleApiResponse(
        'Categories retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error retrieving categories:', error);
      return handleApiResponse(
        'Failed to retrieve categories',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @Post('paginated-list')
  async getPaginatedAllCategories(@Body() query: GenericFilter) {
    try {
      const payload =
        await this.categoryService.getPaginatedAllCategories(query);
      return handleApiResponse(
        'Category list retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to retrieve category list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('export')
  async exportCategoriesToExcel(
    @Body() query: GenericFilter,
    @Res() res: any,
  ) {
    try {
      const payload =
        await this.categoryService.exportCategoriesToExcel(query, res);
      return handleApiResponse(
        'Categories exported successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to export categories',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  // @UseGuards(AdminJwtGuard)
  // @Post('get-by-id/:id')
  // async getCategoryById(@Param('id') id: number) {
  //   try {
  //     const payload = await this.categoryService.getCategoryById(id);
  //     return handleApiResponse(
  //       'Category retrieved successfully',
  //       HttpStatus.OK,
  //       payload,
  //       null,
  //     );
  //   } catch (error) {
  //     console.error('Error retrieving category:', error);
  //     return handleApiResponse(
  //       'Failed to retrieve category',
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //       null,
  //       error.message || error,
  //     );
  //   }
  // }
}
