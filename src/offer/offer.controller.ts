import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { OfferService } from './offer.service';
import { CreateOfferDto } from './dto/create-offer.dto';
import { UpdateOfferDto } from './dto/update-offer.dto';
import { ClaimOfferDto } from './dto/claim-offer.dto';
import { ValidateOfferCodeDto } from './dto/validate-offer-code.dto';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { Public } from 'src/auth/decorators/public.decorator';
import { CurrentUser } from 'src/auth/decorators/user.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';

@Controller('offer')
@UseGuards(UnifiedRolesGuard)
export class OfferController {
  constructor(private readonly offerService: OfferService) {}

  // ── Vendor / Admin Management Endpoints ─────────────────────────────────
  @Post('create')
  @Roles('admin', 'vendor')
  async createOffer(
    @Req() req: any,
    @Body() dto: CreateOfferDto,
    @CurrentUser() user?: any,
  ) {
    try {
      const currentUser = user || req?.user;
      const vendorId =
        currentUser?.role === 'admin' && dto.vendor_id
          ? dto.vendor_id
          : currentUser?.id;
      const payload = await this.offerService.createOffer(vendorId, dto, currentUser);
      return handleApiResponse(
        'Offer created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Failed to create offer:', error);
      return handleApiResponse('Failed to create offer', HttpStatus.BAD_REQUEST, null, error);
    }
  }

  @Get('my-offers')
  @Roles('admin', 'vendor')
  async getMyOffers(
    @Req() req: any,
    @CurrentUser() user?: any,
    @Query('vendorId') queryVendorId?: string,
  ) {
    try {
      const currentUser = user || req?.user;
      if (currentUser?.role === 'admin') {
        const payload = queryVendorId
          ? await this.offerService.getVendorOffers(parseInt(queryVendorId, 10))
          : await this.offerService.getAllOffers();
        return handleApiResponse(
          'Offers retrieved successfully',
          HttpStatus.OK,
          payload,
          null,
        );
      }
      const vendorId = currentUser?.id;
      const payload = await this.offerService.getVendorOffers(vendorId);
      return handleApiResponse(
        'Offers retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Failed to retrieve offers:', error);
      return handleApiResponse('Failed to retrieve offers', HttpStatus.BAD_REQUEST, null, error);
    }
  }

  @Get(':id')
  @Roles('admin', 'vendor')
  async getOfferById(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user?: any,
  ) {
    try {
      const currentUser = user || req?.user;
      const vendorId = currentUser?.id;
      const payload = await this.offerService.getOfferById(vendorId, id, currentUser);
      return handleApiResponse(
        'Offer retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Failed to retrieve offer:', error);
      return handleApiResponse('Failed to retrieve offer', HttpStatus.BAD_REQUEST, null, error);
    }
  }

  @Put(':id')
  @Roles('admin', 'vendor')
  async updateOffer(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOfferDto,
    @CurrentUser() user?: any,
  ) {
    try {
      const currentUser = user || req?.user;
      const vendorId = currentUser?.id;
      const payload = await this.offerService.updateOffer(vendorId, id, dto, currentUser);
      return handleApiResponse(
        'Offer updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Failed to update offer:', error);
      return handleApiResponse('Failed to update offer', HttpStatus.BAD_REQUEST, null, error);
    }
  }

  @Delete(':id')
  @Roles('admin', 'vendor')
  async deleteOffer(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user?: any,
  ) {
    try {
      const currentUser = user || req?.user;
      const vendorId = currentUser?.id;
      const payload = await this.offerService.deleteOffer(vendorId, id, currentUser);
      return handleApiResponse(
        'Offer deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Failed to delete offer:', error);
      return handleApiResponse('Failed to delete offer', HttpStatus.BAD_REQUEST, null, error);
    }
  }

  // ── Customer / Public Endpoints ───────────────────────────────────────────
  @Public()
  @Get('active/:vendorId')
  async getVendorActiveOffers(@Param('vendorId', ParseIntPipe) vendorId: number) {
    try {
      const payload = await this.offerService.getVendorActiveOffers(vendorId);
      return handleApiResponse(
        'Active offers retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Failed to retrieve active offers:', error);
      return handleApiResponse('Failed to retrieve active offers', HttpStatus.BAD_REQUEST, null, error);
    }
  }

  @Public()
  @Get('wheel/:vendorId')
  async getVendorWheelOffers(@Param('vendorId', ParseIntPipe) vendorId: number) {
    return this.getVendorActiveOffers(vendorId);
  }

  @Public()
  @Post('spin/:vendorId')
  async spinOffer(
    @Param('vendorId', ParseIntPipe) vendorId: number,
    @Body() dto: ClaimOfferDto,
  ) {
    try {
      const payload = await this.offerService.spinOffer(vendorId, dto);
      return handleApiResponse(
        'Offer claimed successfully from spin wheel',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Failed to spin offer wheel:', error);
      return handleApiResponse('Failed to spin offer wheel', HttpStatus.BAD_REQUEST, null, error);
    }
  }

  @Public()
  @Post('direct/:vendorId')
  async claimDirectOffer(
    @Param('vendorId', ParseIntPipe) vendorId: number,
    @Body() dto: ClaimOfferDto,
  ) {
    try {
      const payload = await this.offerService.claimDirectOffer(vendorId, dto);
      return handleApiResponse(
        'Direct offer claimed successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Failed to claim direct offer:', error);
      return handleApiResponse('Failed to claim direct offer', HttpStatus.BAD_REQUEST, null, error);
    }
  }

  @Public()
  @Post('validate')
  async validateOfferCode(@Body() dto: ValidateOfferCodeDto) {
    try {
      const payload = await this.offerService.validateOfferCode(dto);
      return handleApiResponse(
        'Offer code is valid',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Invalid offer code:', error);
      return handleApiResponse('Invalid offer code', HttpStatus.BAD_REQUEST, null, error);
    }
  }
}
