import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Res,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { VendorReportService } from './vendor-report.service';
import { CreateVendorReportDto } from './dto/create-vendor-report.dto';
import { UpdateVendorReportDto } from './dto/update-vendor-report.dto';
import { GenerateVendorReportDto } from './dto/vendor-report.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { CurrentUser } from 'src/auth/decorators/user.decorator';

@Controller('vendor-report')
@UseGuards(UnifiedRolesGuard)
export class VendorReportController {
  constructor(private readonly vendorReportService: VendorReportService) {}

  @Post('generate')
  @Roles('admin', 'vendor')
  async generateReport(
    @Body() dto: GenerateVendorReportDto,
    @Res() res: any,
    @CurrentUser() user: any,
  ) {
    try {
      const result = await this.vendorReportService.generateReport(dto, res, user);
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
  @Roles('admin', 'vendor')
  async generatePreview(
    @Body() dto: GenerateVendorReportDto,
    @CurrentUser() user: any,
  ) {
    try {
      const result = await this.vendorReportService.generatePreview(dto, user);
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

  @Post('summary')
  @Roles('admin', 'vendor')
  async generateSummary(
    @Body() dto: GenerateVendorReportDto,
    @CurrentUser() user: any,
  ) {
    try {
      const result = await this.vendorReportService.generateSummary(dto, user);
      return handleApiResponse(
        'Report summary generated successfully',
        HttpStatus.OK,
        result,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to generate report summary',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createVendorReportDto: CreateVendorReportDto) {
    return this.vendorReportService.create(createVendorReportDto);
  }

  @Get()
  findAll() {
    return this.vendorReportService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.vendorReportService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateVendorReportDto: UpdateVendorReportDto,
  ) {
    return this.vendorReportService.update(+id, updateVendorReportDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.vendorReportService.remove(+id);
  }
}
