import { Controller, Get, Post, Body, Patch, Param, Delete, HttpStatus } from '@nestjs/common';
import { DeliveryOptionService } from './delivery-option.service';
import { handleApiResponse } from 'src/common/helpers/response.helper';

@Controller('delivery-option')
export class DeliveryOptionController {
  constructor(private readonly deliveryOptionService: DeliveryOptionService) {}

  @Post('list')
    async list(
    ): Promise<any> {
      try {
        const payload = await this.deliveryOptionService.list();
        return handleApiResponse(
          'Delivery options list successfully',
          HttpStatus.CREATED,
          payload,
          null,
        );
      } catch (error) {
        console.error('Error fetching delivery options:', error);
        return handleApiResponse(
          'Failed to fetch delivery options',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
        );
      }
    }
  
}
