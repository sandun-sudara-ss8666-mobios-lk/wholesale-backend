import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Res,
  HttpStatus,
} from '@nestjs/common';
import { AdminReportService } from './admin-report.service';
import { CreateAdminReportDto } from './dto/create-admin-report.dto';
import { UpdateAdminReportDto } from './dto/update-admin-report.dto';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { GenerateReportDto } from './dto/admin-report.dto';

@Controller('admin-report')
@UseGuards(UnifiedRolesGuard)
@Roles('admin')
export class AdminReportController {
  constructor(private readonly adminReportService: AdminReportService) {}

  @Post('generate')
  async generateReport(@Body() dto: GenerateReportDto, @Res() res: any) {
    try {
      const result = await this.adminReportService.generateReport(dto, res);
      return handleApiResponse(
        'Report generated successfully',
        HttpStatus.OK,
        result,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to generate report',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('preview')
  async generatePreview(@Body() dto: GenerateReportDto) {
    try {
      const result = await this.adminReportService.generatePreview(dto);
      return handleApiResponse(
        'Report preview generated successfully',
        HttpStatus.OK,
        result,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to generate report preview',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createAdminReportDto: CreateAdminReportDto) {
    return this.adminReportService.create(createAdminReportDto);
  }

  @Get()
  findAll() {
    return this.adminReportService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.adminReportService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateAdminReportDto: UpdateAdminReportDto,
  ) {
    return this.adminReportService.update(+id, updateAdminReportDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.adminReportService.remove(+id);
  }
}
