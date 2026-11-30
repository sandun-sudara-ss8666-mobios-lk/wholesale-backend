import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { RegisterVendorDto } from 'src/vendor/dto/register-vendor.dto';
import { VendorService } from 'src/vendor/vendor.service';
import { CreateExternalApiDto } from './dto/create-external-api.dto';
import { UpdateExternalApiDto } from './dto/update-external-api.dto';
import { ExternalApiService } from './external-api.service';
import { CreateSubAdminDto } from 'src/sub_admin/dto/create-sub_admin.dto';
import { SubAdminService } from 'src/sub_admin/sub_admin.service';

@Controller('external-api')
@UseGuards(UnifiedRolesGuard)
export class ExternalApiController {
  constructor(
    private readonly externalApiService: ExternalApiService,
    private readonly vendorService: VendorService,
    private readonly subAdminService: SubAdminService,
  ) {}

  @UseGuards(WholesaleManagementGuard)
  @Roles('admin', 'vendor')
  @Post('vendor/register')
  async createAdmin(@Body() registerVendorDto: RegisterVendorDto) {
    try {
      const payload = await this.vendorService.createVendor(registerVendorDto, false, 'service-provider');
      return handleApiResponse(
        'Vendor registered successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to create vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Roles('external_user')
  @Post('account-manager/create')
  async createSubAdmin(@Body() createSubAdminDto: CreateSubAdminDto) {
    try {
      const payload =
        await this.subAdminService.createSubAdmin(createSubAdminDto);
      return handleApiResponse(
        'Account Manager Created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to create Account Manager',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createExternalApiDto: CreateExternalApiDto) {
    return this.externalApiService.create(createExternalApiDto);
  }

  @Get()
  findAll() {
    return this.externalApiService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.externalApiService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateExternalApiDto: UpdateExternalApiDto,
  ) {
    return this.externalApiService.update(+id, updateExternalApiDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.externalApiService.remove(+id);
  }
}
