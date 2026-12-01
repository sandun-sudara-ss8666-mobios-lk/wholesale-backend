/* eslint-disable prettier/prettier */
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { TemplatePageService } from './template-page.service';
import { CreateTemplatePageDto } from './dto/create-template-page.dto';
import { UpdateTemplatePageDto } from './dto/update-template-page.dto';
import { CurrentUser } from 'src/auth/decorators/user.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { Public } from 'src/auth/decorators/public.decorator';

@Controller('template-page')
@UseGuards(UnifiedRolesGuard)
export class TemplatePageController {
  constructor(private readonly templatePageService: TemplatePageService) {}

  @Post('create')
  @Roles('admin', 'vendor', 'user')
  async create(@Body() dto: CreateTemplatePageDto, @CurrentUser() user: any) {
    try {
      const payload = await this.templatePageService.create(dto, user);
      return handleApiResponse(
        'Template page Created',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Template page create failed',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }

  @Post('view')
  @Public()
  async getByPathAndVendor(
    @Body('path') path: string,
    @Body('vendor_id') vendor_id: number,
  ) {
    try {
      const payload = await this.templatePageService.getByPathAndVendor(
        path,
        vendor_id,
      );
      return handleApiResponse(
        'Template page fetch successfully ',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Template page fetch failed',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }

    @Patch('delete/:id')
      @Roles('admin', 'vendor')
      async deleteTemplatePage(
        @Param('id') id: string,
        @CurrentUser() user: any,
      ) {
        try {
          const payload = await this.templatePageService.softDelete(id, user);

          return handleApiResponse(
            'Template page deleted successfully',
            HttpStatus.OK,
            payload,
            null,
          );
        } catch (error) {
          return handleApiResponse(
            'Template page delete failed',
            HttpStatus.BAD_REQUEST,
            null,
            error,
          );
        }
      }

  @Get()
  findAll() {
    return this.templatePageService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.templatePageService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateTemplatePageDto: UpdateTemplatePageDto,
  ) {
    return this.templatePageService.update(+id, updateTemplatePageDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.templatePageService.remove(+id);
  }
}
