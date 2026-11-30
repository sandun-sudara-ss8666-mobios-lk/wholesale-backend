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
import { SubAdminService } from './sub_admin.service';
import { CreateSubAdminDto } from './dto/create-sub_admin.dto';
import { UpdateSubAdminDto } from './dto/update-sub_admin.dto';
import { Public } from 'src/auth/decorators/public.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { STATUS } from 'src/utils/types';

@Controller('sub-admin')
export class SubAdminController {
  constructor(private readonly subAdminService: SubAdminService) {}

  @Public()
  @Post('create')
  async createSubAdmin(@Body() createSubAdminDto: CreateSubAdminDto) {
    try {
      const payload =
        await this.subAdminService.createSubAdmin(createSubAdminDto);
      return handleApiResponse(
        'Sub admin created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to create sub admin',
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
    @Body('role') role?: string,
    @Body('name') name?: string,
    @Body('sub_admin_id') sub_admin_id?: number,
  ) {
    try {
      const payload =
        await this.subAdminService.list(page, limit, role, name, sub_admin_id);
      return handleApiResponse(
        'Sub admin listed successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to list sub admin',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('update')
  async update(@Body() createSubAdminDto: CreateSubAdminDto) {
    try {
      const payload =
        await this.subAdminService.update(createSubAdminDto);
      return handleApiResponse(
        'Sub admin updated successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to update sub admin',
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
        await this.subAdminService.updateStatus(id, status);
      return handleApiResponse(
        'Sub admin status updated successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to update sub admin status',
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
        await this.subAdminService.delete(id);
      return handleApiResponse(
        'Sub admin deleted successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to delete sub admin',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('view')
  async view(@Body('id') id: number) {
    try {
      const payload =
        await this.subAdminService.view(id);
      return handleApiResponse(
        'Sub admin fetched successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch sub admin',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createSubAdminDto: CreateSubAdminDto) {
    return this.subAdminService.create(createSubAdminDto);
  }

  @Get()
  findAll() {
    return this.subAdminService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.subAdminService.findOne(+id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.subAdminService.remove(+id);
  }
}
