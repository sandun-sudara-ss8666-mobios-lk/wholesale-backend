import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { ForbiddenException } from '@nestjs/common';
import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {
  Controller,
  ParseIntPipe,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  HttpStatus,
  BadRequestException,
  HttpException,
  InternalServerErrorException,
  Req,
  Res,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { AdminJwtGuard } from '../auth/guards/admin-jwt.guard';
import { VendorService } from './vendor.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { VendorJwtGuard } from 'src/auth/guards/vendor-jwt.guard';
import { Public } from 'src/auth/decorators/public.decorator';
import { RegisterVendorDto } from './dto/register-vendor.dto';
import { MarketplaceResponse } from 'src/auth/dto/response.dto';
import {VendorDto} from "./dto/vendor.dto";
import {handleApiResponse} from "../common/helpers/response.helper";
import { UpdateBankDetailsDto } from './dto/update-vendor-bank-details.dto';
import { UpdateVendorPasswordDto } from './dto/update-vendor-password.dto';
import { CheckVendorDto } from './dto/check-vendorDto';
import { BOOLEAN_TYPE, BUNDLE_TYPE } from 'src/utils/types';
import { ServiceProviderService } from 'src/service-provider/service-provider.service';

@Controller('vendor')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  @UseGuards(WholesaleManagementGuard)
  @Post('admin/register')
  async createBySuperAdmin(@Req() req: any, @Body() input: RegisterVendorDto) {
    const payload = await this.vendorService.createVendor({ ...input, is_admin: 'Y' }, false, 'super-admin');
    return handleApiResponse('Vendor registered successfully', HttpStatus.CREATED, payload, null);
  }

  @UseGuards(AdminJwtGuard)
  @Post('certificate/status')
  async certificateStatus(@Req() req: any, @Body('vendor_id', ParseIntPipe) vendorId: number) {
    this.vendorService.assertSuperAdmin(req.user);
    const payload = await this.vendorService.certificateStatus(vendorId);
    return handleApiResponse('Certificate status fetched successfully', HttpStatus.OK, payload, null);
  }

  @Public()
  @UseGuards(WholesaleManagementGuard)
  @Post('register')
  async createAdmin(@Body() registerVendorDto: RegisterVendorDto) {
    try {
      const payload = await this.vendorService.createVendor(registerVendorDto);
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

  @UseGuards(UnifiedRolesGuard)
  @Roles('admin', 'vendor')
  @Post('update-basic-details')
  async updateVendorDetails(@Req() req: any, 
    @Body() updateVendorDetailsDto: UpdateVendorDto,
  ) {
    if (req.user.role === 'vendor' && (req.user.roleType !== 'vendor' || Number(req.body.id) !== Number(req.user.id))) {
      throw new ForbiddenException('Select your own shop.');
    }
    try {
      const payload = await this.vendorService.updateVendorDetails(updateVendorDetailsDto);
      return handleApiResponse(
        'Vendor details updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating vendor details:', error);
      return handleApiResponse(
        'Failed to update vendor details',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(UnifiedRolesGuard)
  @Roles('admin', 'vendor')
  @Post('update-password')
  async updateVendorPassword(@Req() req: any, 
    @Body() updateVendorPasswordDto: UpdateVendorPasswordDto,
  ) {
    if (req.user.role === 'vendor' && (req.user.roleType !== 'vendor' || Number(req.body.id) !== Number(req.user.id))) {
      throw new ForbiddenException('Select your own shop.');
    }
    try {
      await this.vendorService.updateVendorPassword(updateVendorPasswordDto);
      return handleApiResponse(
        'Vendor password updated successfully',
        HttpStatus.OK,
        [],
        null,
      );
    } catch (error) {
      console.error('Error updating vendor password:', error);
      return handleApiResponse(
        'Failed to update vendor password',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(WholesaleManagementGuard)
  @Post('update-password-by-admin')
  async updateVendorPasswordByAdmin(
    @Body() updateVendorPasswordDto: UpdateVendorPasswordDto,
  ) {
    try {
      await this.vendorService.updateVendorPasswordByAdmin(updateVendorPasswordDto);
      return handleApiResponse(
        'Vendor password updated successfully',
        HttpStatus.OK,
        [],
        null,
      );
    } catch (error) {
      console.error('Error updating vendor password:', error);
      return handleApiResponse(
        'Failed to update vendor password',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }


  @UseGuards(UnifiedRolesGuard)
  @Roles('admin', 'vendor')
  @Post('update_bank_details')
  async updateBankDetails(@Req() req: any, 
    @Body() updateBankDetailsDto: UpdateBankDetailsDto
  ) {
    if (req.user.role === 'vendor' && (req.user.roleType !== 'vendor' || Number(req.body.vendor_id) !== Number(req.user.id))) {
      throw new ForbiddenException('Select your own shop.');
    }
    try {
      const payload = await this.vendorService.updateBankDetails(updateBankDetailsDto);
      return handleApiResponse(
        'Bank details updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating bank details:', error);
      return handleApiResponse(
        'Failed to update bank details',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(AdminJwtGuard)
  @Post('status/update')
  async vendorStatusUpdate(
    @Req() req: any,
    @Body('vendor_id', ParseIntPipe) vendorId: number,
    @Body('status') status: string
  ): Promise<any> {
    try {
      this.vendorService.assertSuperAdmin(req.user);
      const payload = await this.vendorService.updateVendorStatus(vendorId, status);
      return handleApiResponse(
        'Vendor status updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating vendor status:', error);
      return handleApiResponse(
        'Failed to update vendor status',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(WholesaleManagementGuard)
  @Post('trust/update')
  async updateVendorTrust(
    @Req() req: any,
    @Body('vendor_id') vendorId: number,
    @Body('status') status: BOOLEAN_TYPE
  ): Promise<any> {
    try {
      const payload = await this.vendorService.updateVendorTrust(vendorId, status);
      return handleApiResponse(
        'Vendor trust status updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating vendor status:', error);
      return handleApiResponse(
        'Failed to update vendor trust status',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(WholesaleManagementGuard)
  @Post('verify/update')
  async updateVendorVerify(
    @Body('vendor_id') vendorId: number,
    @Body('status') status: BOOLEAN_TYPE
  ): Promise<any> {
    try {
      const payload = await this.vendorService.updateVendorVerify(vendorId, status);
      return handleApiResponse(
        'Vendor verify status updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating vendor verify:', error);
      return handleApiResponse(
        'Failed to update vendor verify status',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }


  @UseGuards(WholesaleManagementGuard)
  @Post('list')
  async getVendorsList(@Body() vendorDto: VendorDto) {
    try {
      const payload = await this.vendorService.getVendorsList(vendorDto);
      return handleApiResponse(
        'Vendor list fetch successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch vendor list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('view')
  async findById(@Body('id') id: number) {
    try {
      const payload = await this.vendorService.viewVendor(id);
      return handleApiResponse(
        'Vendor fetch successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('view-by-slug')
  async getVendorByShopSlug(@Body('slug') slug: string) {
    try {
      const payload = await this.vendorService.getVendorByShopSlug(slug);
      return handleApiResponse(
        'Vendor fetch successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('check')
  async checkVendorExists(@Body() checkVendorDto: CheckVendorDto) {
    try {
      const payload = await this.vendorService.checkVendorExists(checkVendorDto);
      return handleApiResponse(
        'Vendor checked successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to check vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(WholesaleManagementGuard)
  @Post('subscription/change')
  async changeSubscriptionPlan(@Body('vendor_id') vendor_id: number,@Body('subscription_plan_id') subscription_plan_id: number) {
    try {
      const payload = await this.vendorService.changeSubscriptionPlan(vendor_id,subscription_plan_id);
      return handleApiResponse(
          'Vendor subscription plan changed successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
          'Failed to change subscription plan',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @UseGuards(WholesaleManagementGuard)
  @Post('bundle/add')
  async addBundlePackage(@Body('vendor_id') vendor_id: number,@Body('bundle_package_id') bundle_package_id: number) {
    try {
      const payload = await this.vendorService.addBundlePackage(vendor_id,bundle_package_id);
      return handleApiResponse(
          'Vendor bundle package added successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
          'Failed to add bundle package',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @UseGuards(UnifiedRolesGuard)
  @Roles('admin', 'vendor')
  @Post('bundle/view')
  async getVendorBundles(@Req() req: any, @Body('vendor_id') vendor_id: number) {
    if (req.user.role === 'vendor' && (req.user.roleType !== 'vendor' || Number(req.body.vendor_id) !== Number(req.user.id))) {
      throw new ForbiddenException('Select your own shop.');
    }
    try {
      const payload = await this.vendorService.getVendorBundles(vendor_id);
      return handleApiResponse(
          'Vendor bundle packages fetched successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
          'Failed to fetch bundle packages',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @UseGuards(VendorJwtGuard)
  @Get('protected')
  vendorProtectedRoute() {
    return 'Vendor Protected Route';
  }

  @Post()
  create(@Body() createVendorDto: CreateVendorDto) {
    return this.vendorService.create(createVendorDto);
  }

  @Get()
  findAll() {
    return this.vendorService.findAll();
  }

  @UseGuards(WholesaleManagementGuard)
  @Post('list')
  async listVendors(@Body() vendorDto: VendorDto) {
    try {
      const payload = await this.vendorService.listVendors(vendorDto);
      return handleApiResponse(
          'Vendor fetch successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
          'Failed to fetch vendor',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @UseGuards(WholesaleManagementGuard)
  @Post('export')
  async exportVendorsToExcel(
    @Body() vendorDto: VendorDto, 
    @Res() res: any
  ) {
    try {
      const payload = await this.vendorService.exportVendorsToExcel(vendorDto, res);
      return handleApiResponse(
          'Vendor export successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
          'Failed to export vendor',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }


  @UseGuards(WholesaleManagementGuard)
  @Post('search')
  async searchAll(@Body() vendorDto: VendorDto) {
    try {
      const payload = await this.vendorService.searchAll(vendorDto);
      return handleApiResponse(
        'Vendor fetch successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch vendor',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(WholesaleManagementGuard)
  @Post('subscription/list')
  async getVendorsWithSubscription(@Body() vendorDto: VendorDto) {
    try {
      const payload = await this.vendorService.getVendorsWithSubscription(vendorDto);
      return handleApiResponse(
        'Vendors with subscription list fetch successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch vendors with subscription list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(UnifiedRolesGuard)
  @Roles('admin', 'vendor')
  @Post('available/product-counts')
  async getAvailableProductAndServiceCounts(@Req() req: any, 
    @Body('vendor_id') vendor_id: number,
    @Body('type') type: BUNDLE_TYPE,
  ) {
    if (req.user.role === 'vendor' && (req.user.roleType !== 'vendor' || Number(req.body.vendor_id) !== Number(req.user.id))) {
      throw new ForbiddenException('Select your own shop.');
    }
    try {
      const payload = await this.vendorService.getAvailableProductAndServiceCounts(vendor_id, type);
      return handleApiResponse(
        'Available product and service counts fetch successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch available product and service counts',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(UnifiedRolesGuard)
  @Roles('admin', 'vendor')
  @Post('preview-token/generate')
  async generatePreviewToken(@Req() req: any, @Body('vendor_id') vendor_id: number) {
    if (req.user.role === 'vendor' && (req.user.roleType !== 'vendor' || Number(req.body.vendor_id) !== Number(req.user.id))) {
      throw new ForbiddenException('Select your own shop.');
    }
    try {
      const payload = await this.vendorService.generatePreviewToken(vendor_id);
      return handleApiResponse(
        'Preview token generated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to generate preview token',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('preview')
  async viewVendorByPreviewToken(@Body('preview_token') preview_token: string) {
    try {
      const payload = await this.vendorService.getVendorByPreviewToken(preview_token);
      return handleApiResponse(
        'Vendor preview fetched successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch vendor preview',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }

  @UseGuards(UnifiedRolesGuard)
  @Roles('admin', 'vendor')
  @Post('set-template')
  async setVendorTemplate(@Req() req: any, @Body('vendor_id') vendor_id: number, @Body('template_id') template_id: number) {
    if (req.user.role === 'vendor' && (req.user.roleType !== 'vendor' || Number(req.body.vendor_id) !== Number(req.user.id))) {
      throw new ForbiddenException('Select your own shop.');
    }
    try {
      const payload = await this.vendorService.setVendorTemplate(vendor_id, template_id);
      return handleApiResponse(
        'Vendor template set successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to set vendor template',
        HttpStatus.BAD_REQUEST,
        null,
        error,
      );
    }
  }


  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.vendorService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateVendorDto: UpdateVendorDto) {
    return this.vendorService.update(+id, updateVendorDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.vendorService.remove(+id);
  }
}
