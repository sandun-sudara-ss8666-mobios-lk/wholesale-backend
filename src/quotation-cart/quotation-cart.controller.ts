import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import { Body, Controller, HttpStatus, Post, Get, Param, UseGuards } from '@nestjs/common';
import { QuotationCartService } from './quotation-cart.service';
import { QuotationDto } from './dto/quotation.dto';
import { handleApiResponse } from '../common/helpers/response.helper';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

@UseGuards(WholesaleManagementGuard)
@Controller('quotation')
@UseGuards(UnifiedRolesGuard)
export class QuotationCartController {
  constructor(private readonly quotationService: QuotationCartService) {}

  @Post('add')
  @Roles('admin', 'vendor', 'user')
  async createQuotation(@Body() quotationDto: QuotationDto) {
    try {
      const payload = await this.quotationService.add(quotationDto);
      return handleApiResponse(
        'Quotation created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (e) {
      return handleApiResponse(
        'Failed to create quotation',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }

  @Post('list')
  @Roles('admin', 'vendor', 'user')
  async findPendingQuotations(
    @Body('user_id') userId?: number,
    @Body('guest_id') guestId?: string,
  ) {
    try {
      const quotations = await this.quotationService.findPendingQuotations(
        userId,
        guestId,
      );

      return handleApiResponse(
        'Fetched pending quotations successfully',
        HttpStatus.OK,
        quotations,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to fetch pending quotations',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }

  @Post('update')
  @Roles('admin', 'vendor', 'user')
  async updateQuotationQuantity(
    @Body('user_id') userId: number | undefined,
    @Body('guest_id') guestId: string | undefined,
    @Body('product_id') productId: string,
    @Body('variation_id') variationId: number,
    @Body('qty') qty: number,
  ) {
    try {
      const updatedItem =
        await this.quotationService.updateQuotationItemQuantity(
          userId || null,
          guestId || null,
          productId,
          variationId,
          qty,
        );

      return handleApiResponse(
        'Product quantity updated successfully',
        HttpStatus.OK,
        updatedItem,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to update product quantity',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }

  @Post('remove')
  @Roles('admin', 'vendor', 'user')
  async removeQuotationItem(
    @Body('user_id') userId: number | undefined,
    @Body('guest_id') guestId: string | undefined,
    @Body('product_id') productId: string,
    @Body('variation_id') variationId: number,
  ) {
    try {
      const updatedQuotation =
        await this.quotationService.removeItemFromQuotation(
          userId || null,
          guestId || null,
                 productId,
            variationId,
        );

      return handleApiResponse(
        'Product removed from quotation successfully',
        HttpStatus.OK,
        updatedQuotation,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to remove product from quotation',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }
}
