/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {Controller, Query, Get, Post, Body, Patch, Param, Delete, HttpStatus, Req, UseGuards, Res, Headers, UnauthorizedException, BadRequestException, UseInterceptors, UploadedFile} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { UploadBankSlipDto } from './dto/upload-bank-slip.dto';
import {handleApiResponse} from "../common/helpers/response.helper";
import { Roles } from 'src/auth/decorators/roles.decorator';
// import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Public } from 'src/auth/decorators/public.decorator';
import { CurrentUser } from 'src/auth/decorators/user.decorator';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';

@Controller(['order', 'orders'])
@UseGuards(UnifiedRolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('quote')
  @Public()
  @Roles('admin', 'vendor', 'user', 'guest_user')
  async quote(@Body() dto: CreateOrderDto) {
    return this.ordersService.quote(dto);
  }

  @Post('create')
  @Roles('admin', 'vendor', 'user', 'guest_user', 'order_guest')
  async create(@Body() createOrderDto: CreateOrderDto, @CurrentUser() user: any) {
    console.log(user);
    try {
      const payload = await this.ordersService.create(createOrderDto, user);
      return handleApiResponse(
        'Order created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      if (error.getStatus) throw error;
      console.log(error);
      return handleApiResponse(
        'Failed to create order',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('test-create')
  async testCreate(@Body() createOrderDto: CreateOrderDto) {
    try {
      // Fake user for audit purpose
      const fakeUser = {
        id: 1,
        name: 'Test User',
        email: 'test@test.com',
      };

      const payload = await this.ordersService.create(createOrderDto, fakeUser);

      return {
        success: true,
        message: 'Order created successfully',
        data: payload,
      };
    } catch (error) {
      console.log(error);

      return {
        success: false,
        message: 'Failed to create order',
        error: error.message || error,
      };
    }
  }

  
  private scopeOrderQuery(dto: CreateOrderDto, user: any): CreateOrderDto {
    if (user.role === 'vendor') return {...dto, order_type: 'VENDOR', vendor_id: Number(user.roleType === 'sub-vendor' ? user.main_vendor : user.id)};
    if (user.role === 'user') return {...dto, user_id: Number(user.id)};
    return dto;
  }

  @Post('view')
  @Roles('admin', 'vendor', 'user')
  async view(@Body() createOrderDto: CreateOrderDto, @CurrentUser() user) {
    try {
      const payload = await this.ordersService.view(this.scopeOrderQuery(createOrderDto,user),user.role === 'user' ? Number(user.id) : undefined);
      return handleApiResponse(
        'Order view successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to create order',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('list')
  @Roles('admin', 'vendor', 'user')
  async list(@Body() createOrderDto: CreateOrderDto, @CurrentUser() user) {
    try {
      const payload = await this.ordersService.list(this.scopeOrderQuery(createOrderDto,user));
      return handleApiResponse(
        'Order list successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to list orders',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('export')
  @Roles('admin', 'vendor', 'user')
  async exportOrdersToExcel(
    @Body() createOrderDto: CreateOrderDto,
    @Res() res: any,
    @CurrentUser() user,
  ) {
    try {
      const payload = await this.ordersService.exportOrdersToExcel(this.scopeOrderQuery(createOrderDto,user), res);
      return handleApiResponse(
        'Order list exported successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to export orders',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Get('fulfillment/vendors')
  @Roles('admin')
  fulfillmentVendors(@CurrentUser() user) {
    return this.ordersService.fulfillmentVendors(user);
  }

  @Patch(':id/delivery/amounts')
  @Roles('admin')
  deliveryAmounts(@Param('id') id, @Body() amounts, @CurrentUser() user) {
    return this.ordersService.updateDeliveryAmounts(Number(id), amounts,user);
  }

  @Get('fulfillment')
  @Roles('admin', 'vendor')
  fulfillment(@CurrentUser() user, @Query('vendor') vendor, @Query('page') page, @Query('status') status) {
    return this.ordersService.fulfillmentQueue(user, Number(vendor), Math.max(1, parseInt(page) || 1),status);
  }

  @Post('status/update')
  @Roles('admin', 'vendor')
  async statusUpdate(@Body() body, @CurrentUser() user: any) {
    if (body.order_product_id) throw new BadRequestException('Update the whole order');
    const order = await this.ordersService.statusUpdate(Number(body.order_id), body.status, user, body.note);
    return handleApiResponse('Order updated', HttpStatus.OK, order, null);
  }

  @Post('payment/status/update')
  @Roles('admin', 'vendor')
  async paymentStatusUpdate(
    @Req() req: any,
    @Body('order_id') id: number,
    @Body('vendor_id') vendor_id: number,
    @Body('status') status: string,
    @CurrentUser() user: any
  ): Promise<any> {
    try {
      const payload = await this.ordersService.paymentStatusUpdate(
        id,
        vendor_id,
        status,
        user,
      );
      return handleApiResponse(
        'Payment status updated successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error updating payment status:', error);
      return handleApiResponse(
        'Failed to update payment status',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('count')
  @Public()
  async count(@Body() createOrderDto: CreateOrderDto) {
    try {
      const count = await this.ordersService.count(createOrderDto);
      return handleApiResponse(
        'Count fetched successfully',
        HttpStatus.OK,
        { count },
        null,
      );
    } catch (error) {
      console.error('Error fetching count:', error);
      return handleApiResponse(
        'Failed to fetch count',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }


  @Public()
  @Get(':orderNumber/confirmation')
  async getConfirmation(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-order-confirmation-token') confirmationToken: string,
  ) {
    try {
      if (!confirmationToken) {
        throw new UnauthorizedException('X-Order-Confirmation-Token header is required');
      }
      const payload = await this.ordersService.getOrderConfirmation(orderNumber, confirmationToken);
      return handleApiResponse(
        'Order confirmation fetched successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        error.message || 'Failed to fetch order confirmation',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Get()
  findAll() {
    return this.ordersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateOrderDto: UpdateOrderDto) {
    return this.ordersService.update(+id, updateOrderDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ordersService.remove(+id);
  }
}
