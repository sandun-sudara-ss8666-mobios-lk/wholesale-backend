import { UseGuards } from '@nestjs/common';
import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpStatus,
} from '@nestjs/common';
import { SubVendorsService } from './sub_vendors.service';
import { CreateSubVendorDto } from './dto/create-sub_vendor.dto';
import { UpdateSubVendorDto } from './dto/update-sub_vendor.dto';
import { Public } from 'src/auth/decorators/public.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { STATUS } from 'src/utils/types';

@UseGuards(WholesaleManagementGuard)
@Controller('sub-vendors')
export class SubVendorsController {
  constructor(private readonly subVendorsService: SubVendorsService) {}

  @Public()
  @Post('create')
  async createSubVendor(@Body() createSubVendorDto: CreateSubVendorDto) {
    try {
      const payload =
        await this.subVendorsService.createSubVendor(createSubVendorDto);
      return handleApiResponse(
        'Sub vendor created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to create sub vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('list')
  async list(
    @Body('page') page: number,
    @Body('limit') limit: number,
    @Body('main_vendor_id') main_vendor_id: number,
    @Body('role') role?: string,
    @Body('name') name?: string,
  ) {
    try {
      const payload =
        await this.subVendorsService.list(page, limit, main_vendor_id, role, name);
      return handleApiResponse(
        'Sub vendor listed successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to list sub vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('update')
  async updateSubVendor(@Body() createSubVendorDto: CreateSubVendorDto) {
    try {
      const payload =
        await this.subVendorsService.updateSubVendor(createSubVendorDto);
      return handleApiResponse(
        'Sub vendor updated successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to update sub vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('status/update')
  async updateStatus(
    @Body('id') id: number, 
    @Body('status') status: STATUS
  ) {
    try {
      const payload =
        await this.subVendorsService.updateStatus(id, status);
      return handleApiResponse(
        'Sub vendor updated successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to update sub vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('view')
  async viewSubVendor(@Body('id') id: number) {
    try {
      const payload =
        await this.subVendorsService.viewSubVendor(id);
      return handleApiResponse(
        'Sub vendor fetched successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch sub vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('delete')
  async delete(@Body('id') id: number) {
    try {
      const payload =
        await this.subVendorsService.delete(id);
      return handleApiResponse(
        'Sub vendor fetched successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch sub vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createSubVendorDto: CreateSubVendorDto) {
    return this.subVendorsService.create(createSubVendorDto);
  }

  @Get()
  findAll() {
    return this.subVendorsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.subVendorsService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateSubVendorDto: UpdateSubVendorDto,
  ) {
    return this.subVendorsService.update(+id, updateSubVendorDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.subVendorsService.remove(+id);
  }
}
