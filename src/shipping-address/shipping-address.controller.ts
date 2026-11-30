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
import { ShippingAddressService } from './shipping-address.service';
import { CreateShippingAddressDto } from './dto/create-shipping-address.dto';
import { UpdateShippingAddressDto } from './dto/update-shipping-address.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { UserJwtGuard } from 'src/auth/guards/user-jwt.guard';

@Controller('shipping-address')
export class ShippingAddressController {
  constructor(
    private readonly shippingAddressService: ShippingAddressService,
  ) {}

  // @Post('create')
  // async addShipping(
  //   @Body() createShippingAddressDto: CreateShippingAddressDto,
  // ) {
  //   try {
  //     const payload = await this.shippingAddressService.addShipping(
  //       createShippingAddressDto,
  //     );
  //     return handleApiResponse(
  //       'Shpping address added successfully',
  //       HttpStatus.CREATED,
  //       payload,
  //       null,
  //     );
  //   } catch (error) {
  //     console.error(error);
  //     return handleApiResponse(
  //       'Failed to add shipping address',
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //       null,
  //       error,
  //     );
  //   }
  // }

  @Post()
  create(@Body() createShippingAddressDto: CreateShippingAddressDto) {
    return this.shippingAddressService.create(createShippingAddressDto);
  }

  @Get()
  findAll() {
    return this.shippingAddressService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.shippingAddressService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateShippingAddressDto: UpdateShippingAddressDto,
  ) {
    return this.shippingAddressService.update(+id, updateShippingAddressDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.shippingAddressService.remove(+id);
  }
}
