import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  HttpStatus,
  Patch,
  UseGuards,
  Res,
  Query,
} from '@nestjs/common';
import { BrandService } from './brand.service';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';
import { Brand } from './entities/brand.entity';
import { HttpException } from '@nestjs/common';
import { MarketplaceResponse } from 'src/auth/dto/response.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { AdminJwtGuard } from 'src/auth/guards/admin-jwt.guard';
import { Public } from 'src/auth/decorators/public.decorator';

@Controller('brands')
export class BrandController {
  constructor(private readonly brandService: BrandService) {}

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('create')
  async create(@Body() createBrandDto: CreateBrandDto) {
    try {
      const payload = await this.brandService.create(createBrandDto);
      return handleApiResponse(
        'Brand created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error creating brand:', error);
      return handleApiResponse(
        'Failed to create Brand',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Get('list')
  async findAll(@Query('vendor_id') vendorId?: string) {
    try {
      const numericVendorId =
        vendorId !== undefined && vendorId !== null && vendorId !== ''
          ? Number(vendorId)
          : undefined;
      const brands = await this.brandService.findAll(numericVendorId);
      return handleApiResponse(
        'Brands retrieved successfully',
        HttpStatus.OK,
        brands,
        null,
      );
    } catch (error) {
      console.error('Error fetching brands:', error);
      return handleApiResponse(
        'Failed to fetch brands',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('paginated-list')
  async getPaginatedBrands(@Body() filterParams: { limit: number; page: number; name: string }) {
    try {
      const payload = await this.brandService.getPaginatedBrands(filterParams);
      return handleApiResponse(
        'Paginated brand list retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error fetching paginated brand list:', error);
      return handleApiResponse(
        'Failed to fetch paginated brand list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('export')
  async exportBrandsToExcel(
    @Body() filterParams: { name: string },
    @Res() res: any
  ) {
    try {
      const payload = await this.brandService.exportBrandsToExcel(filterParams, res);
      return handleApiResponse(
        'Brand list exported successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error exporting brand list:', error);
      return handleApiResponse(
        'Failed to export brand list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Get(':id')
  async findOne(@Param('id') id: number) {
    try {
      const brand = await this.brandService.findOne(id);
      return new MarketplaceResponse(
        HttpStatus.OK,
        'Brand retrieved successfully',
        brand,
      );
    } catch (error) {
      console.error('Error fetching brand:', error);
      throw new HttpException(
        new MarketplaceResponse(
          HttpStatus.BAD_REQUEST,
          error.message || 'Error fetching brand',
          null,
        ),
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('update')
  async update(
    @Body('id') id: number,
    @Body() updateBrandDto: UpdateBrandDto,
  ) {
    try {
      const updatedBrand = await this.brandService.update(id, updateBrandDto);
      return new MarketplaceResponse(
        HttpStatus.OK,
        'Brand updated successfully',
        updatedBrand,
      );
    } catch (error) {
      console.error('Error updating brand:', error);
      throw new HttpException(
        new MarketplaceResponse(
          HttpStatus.BAD_REQUEST,
          error.message || 'Error updating brand',
          null,
        ),
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @UseGuards(WholesaleManagementGuard)
  @Post('delete')
  async remove(@Body('id') id: number) {
    try {
      const payload = await this.brandService.remove(id);
      return handleApiResponse(
        'Brand deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      )
    } catch (error) {
      console.error('Error deleting brand:', error);
      return handleApiResponse(
        'Failed to delete brand',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
}
