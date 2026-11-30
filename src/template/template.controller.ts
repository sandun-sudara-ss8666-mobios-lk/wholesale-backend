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
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { TemplateService } from './template.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { ListTemplateDto } from './dto/list-template.dto';
import { ViewTemplateDto } from './dto/view-template.dto';
import { DeleteTemplateDto } from './dto/delete-template.dto';
import { UpdateTemplateStatusDto } from './dto/update-template-status.dto';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { CurrentUser } from 'src/auth/decorators/user.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';

@Controller('template')
@UseGuards(UnifiedRolesGuard)
export class TemplateController {
  constructor(private readonly templateService: TemplateService) {}

  @Post('create')
  @Roles('admin')
  @UseInterceptors(FileInterceptor('image'))
  async create(
    @Body() dto: CreateTemplateDto,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: any,
  ) {
    try {
      const payload = await this.templateService.create(dto, file, user);
      return handleApiResponse(
        'Template created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to create template',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }

  @Post('list')
  @Roles('admin', 'vendor', 'user')
  async list(@Body() dto: ListTemplateDto) {
    try {
      const payload = await this.templateService.list(
        dto.page,
        dto.limit,
        dto.search,
        dto.isActive,
      );
      return handleApiResponse(
        'Template list fetched successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to fetch template list',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }

  @Post('view')
  @Roles('admin')
  async view(@Body() dto: ViewTemplateDto) {
    try {
      const payload = await this.templateService.view(
        dto.id,
        dto.template_code,
      );
      return handleApiResponse(
        'Template fetched successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to fetch template',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }

  @Post('update')
  @Roles('admin')
  @UseInterceptors(FileInterceptor('image'))
  async update(
    @Body() dto: UpdateTemplateDto,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: any,
  ) {
    try {
      const payload = await this.templateService.update(dto, file, user);
      return handleApiResponse(
        'Template updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to update template',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }

  @Post('status/update')
  @Roles('admin')
  async updateStatus(
    @Body() dto: UpdateTemplateStatusDto,
    @CurrentUser() user: any,
  ) {
    try {
      const payload = await this.templateService.updateStatus(
        dto.id,
        dto.template_code,
        dto.isActive,
        user,
      );
      return handleApiResponse(
        'Template status updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to update template status',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }

  @Post('delete')
  @Roles('admin')
  async delete(@Body() dto: DeleteTemplateDto) {
    try {
      const payload = await this.templateService.delete(
        dto.id,
        dto.template_code,
      );
      return handleApiResponse(
        'Template deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to delete template',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }

  // REST compatibility routes
  @Get()
  async findAll() {
    return this.list({ page: 1, limit: 100 });
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const isNum = !isNaN(+id);
    return this.view({
      id: isNum ? +id : undefined,
      template_code: isNum ? undefined : id,
    });
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('image'))
  @Roles('admin')
  async updateRest(
    @Param('id') id: string,
    @Body() dto: UpdateTemplateDto,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: any,
  ) {
    return this.update({ ...dto, id: +id }, file, user);
  }

  @Delete(':id')
  @Roles('admin')
  async remove(@Param('id') id: string) {
    const isNum = !isNaN(+id);
    return this.delete({
      id: isNum ? +id : undefined,
      template_code: isNum ? undefined : id,
    });
  }
}
