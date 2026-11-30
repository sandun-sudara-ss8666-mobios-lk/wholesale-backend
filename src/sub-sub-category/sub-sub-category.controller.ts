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
import { SubSubCategoryService } from './sub-sub-category.service';
import { CreateSubSubCategoryDto } from './dto/create-sub-sub-category.dto';
import { UpdateSubSubCategoryDto } from './dto/update-sub-sub-category.dto';
import { AdminJwtGuard } from 'src/auth/guards/admin-jwt.guard';
import { SubSubCategoryDto } from './dto/sub-sub-category.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { GenericFilter } from 'src/utils/generic.filter';
import { Public } from 'src/auth/decorators/public.decorator';

@Controller('sub-sub-category')
export class SubSubCategoryController {
  constructor(private readonly subSubCategoryService: SubSubCategoryService) {}

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('create')
  async createSubSubCategory(@Body() subSubcategoryDto: SubSubCategoryDto) {
    try {
      const payload =
        await this.subSubCategoryService.createSubSubCategory(
          subSubcategoryDto,
        );
      return handleApiResponse(
        'Sub sub Category created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error creating sub category:', error);
      return handleApiResponse(
        'Failed to create sub sub category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @Post('paginated-list')
  async getPaginatedAllSubSubCategories(@Body() query: GenericFilter) {
    try {
      const payload =
        await this.subSubCategoryService.getPaginatedAllSubSubCategories(query);
      return handleApiResponse(
        'Sub sub category list retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to retrieve sub sub category list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('export')
  async exportSubSubCategoriesToExcel(
    @Body() query: GenericFilter,
    @Res() res: any,
  ) {
    try {
      const payload =
        await this.subSubCategoryService.exportSubSubCategoriesToExcel(query, res);
      return handleApiResponse(
        'Sub sub categories exported retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to export sub sub categories',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('update')
  async updateSubSubCategory(
    @Body('id') id: number,
    @Body() subSubCategoryDto: SubSubCategoryDto,
  ) {
    try {
      const payload = await this.subSubCategoryService.updateSubSubCategory(
        id,
        subSubCategoryDto,
      );
      return handleApiResponse(
        'Sub sub category updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating sub-sub-category:', error);
      return handleApiResponse(
        'Failed to update sub-sub-category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('delete')
  async deleteSubSubCategory(@Body('id') id: number) {
    try {
      const payload = await this.subSubCategoryService.deleteSubSubCategory(id);
      return handleApiResponse(
        'Sub sub Category deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error deleting sub sub category:', error);
      return handleApiResponse(
        'Failed to delete sub sub category',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('list')
  async getSubSubCategoriesByCategoryId(
    @Body('sub_category_id') sub_category_id: number,
    @Body('vendor_id') vendor_id: number
  ) {
    try {
      const payload =
        await this.subSubCategoryService.getSubSubCategoriesByCategoryId(sub_category_id, vendor_id);
      return handleApiResponse(
        'Sub-sub-categories retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error retrieving sub-sub-categories:', error);
      return handleApiResponse(
        'Failed to retrieve sub-sub-categories',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error.message || error,
      );
    }
  }

  @Post()
  create(@Body() createSubSubCategoryDto: CreateSubSubCategoryDto) {
    return this.subSubCategoryService.create(createSubSubCategoryDto);
  }

  @Get()
  findAll() {
    return this.subSubCategoryService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.subSubCategoryService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateSubSubCategoryDto: UpdateSubSubCategoryDto,
  ) {
    return this.subSubCategoryService.update(+id, updateSubSubCategoryDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.subSubCategoryService.remove(+id);
  }
}
