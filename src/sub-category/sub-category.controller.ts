import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  HttpStatus,
  Res,
} from '@nestjs/common';
import { SubCategoryService } from './sub-category.service';
import { CreateSubCategoryDto } from './dto/create-sub-category.dto';
import { UpdateSubCategoryDto } from './dto/update-sub-category.dto';
import { AdminJwtGuard } from 'src/auth/guards/admin-jwt.guard';
import { SubCategoryDto } from './dto/sub-category.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { GenericFilter } from 'src/utils/generic.filter';
import { Public } from 'src/auth/decorators/public.decorator';

@Controller('sub-category')
export class SubCategoryController {
  constructor(private readonly subCategoryService: SubCategoryService) {}

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('create')
  async createSubCategory(@Body() subCategoryDto: SubCategoryDto) {
    try {
      const payload =
        await this.subCategoryService.createSubCategory(subCategoryDto);
      return handleApiResponse(
        'Sub Category created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error creating sub sub category:', error);
      return handleApiResponse(
        'Failed to create sub sub category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('update')
  async updateSubCategory(
    @Body('id') id: number,
    @Body() subCategoryDto: SubCategoryDto,
  ) {
    try {
      const payload = await this.subCategoryService.updateSubCategory(
        id,
        subCategoryDto,
      );
      return handleApiResponse(
        'Sub-category updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating sub-category:', error);
      return handleApiResponse(
        'Failed to update sub-category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('delete')
  async deleteSubCategory(@Body('id') id: number) {
    try {
      const payload = await this.subCategoryService.deleteSubCategory(id);
      return handleApiResponse(
        'Sub Category deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error deleting sub category:', error);
      return handleApiResponse(
        'Failed to delete sub category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('list')
  async getSubCategoriesByCategoryId(
    @Body('category_id') category_id: number,
    @Body('vendor_id') vendor_id: number
  ) {
    try {
      const payload =
        await this.subCategoryService.getSubCategoriesByCategoryId(category_id, vendor_id);
      return handleApiResponse(
        'Sub-categories retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error retrieving sub-categories:', error);
      return handleApiResponse(
        'Failed to retrieve sub-categories',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error.message || error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @Post('paginated-list')
  async getPaginatedAllSubCategories(@Body() query: GenericFilter) {
    try {
      const payload =
        await this.subCategoryService.getPaginatedAllSubCategories(query);
      return handleApiResponse(
        'Sub category list retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to retrieve sub category list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('export')
  async exportSubCategoriesToExcel(
    @Body() query: GenericFilter,
    @Res() res: any,
  ) {
    try {
      const payload =
        await this.subCategoryService.exportSubCategoriesToExcel(query, res);
      return handleApiResponse(
        'Sub categories exported successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to export sub categories',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  // @UseGuards(AdminJwtGuard)
  // @Post('get-by-id/:id')
  // async getSubCategoryById(@Param('id') id: number) {
  //   try {
  //     const payload = await this.subCategoryService.getSubCategoryById(id);
  //     return handleApiResponse(
  //       'Sub-category retrieved successfully',
  //       HttpStatus.OK,
  //       payload,
  //       null,
  //     );
  //   } catch (error) {
  //     console.error('Error retrieving sub-category:', error);
  //     return handleApiResponse(
  //       'Failed to retrieve sub-category',
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //       null,
  //       error.message || error,
  //     );
  //   }
  // }

  

  @Post()
  create(@Body() createSubCategoryDto: CreateSubCategoryDto) {
    return this.subCategoryService.create(createSubCategoryDto);
  }

  @Get()
  findAll() {
    return this.subCategoryService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.subCategoryService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateSubCategoryDto: UpdateSubCategoryDto,
  ) {
    return this.subCategoryService.update(+id, updateSubCategoryDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.subCategoryService.remove(+id);
  }
}
