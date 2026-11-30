import {Controller, Get, Post, Body, Patch, Param, Delete, HttpStatus} from '@nestjs/common';
import { UserAddressService } from './user-address.service';
import { CreateUserAddressDto } from './dto/create-user-address.dto';
import {handleApiResponse} from "../common/helpers/response.helper";
import {CreateUserAddressMultiDto} from "./dto/create-user-address-multi.dto";

@Controller('user-address')
export class UserAddressController {
  constructor(private readonly userAddressService: UserAddressService) {}

  @Post('view')
  async findOne(@Body() createUserAddressDto: CreateUserAddressDto) {
    try {
      const payload = await this.userAddressService.findByUserId(createUserAddressDto.user_id,createUserAddressDto.type);
      return handleApiResponse(
          'User address view successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to user address view',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }



  @Post('list')
  async list(@Body() createUserAddressDto: CreateUserAddressDto) {
    try {
      const payload = await this.userAddressService.list(createUserAddressDto.user_id);
      return handleApiResponse(
          'User address view successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to user address view',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }
  @Post('add')
  async add(@Body() createUserAddressDto: CreateUserAddressDto) {
    try {
      const payload = await this.userAddressService.addAddress(createUserAddressDto);
      return handleApiResponse(
          'User address add successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to user address add',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @Post('add/multi')
  async addMulti(@Body() createUserAddressDto: CreateUserAddressMultiDto) {
    try {
      const payload = await this.userAddressService.addMulti(createUserAddressDto);
      return handleApiResponse(
          'User address add successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to user address add',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }
  @Post('update')
  async update(@Body() createUserAddressDto: CreateUserAddressDto) {
    try {
      const payload = await this.userAddressService.updateAddress(createUserAddressDto);
      return handleApiResponse(
          'User address update successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to user address update',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @Post('update/default')
  async updateAddressToDefault(@Body() createUserAddressDto: CreateUserAddressDto) {
    try {
      const payload = await this.userAddressService.updateAddressToDefault(createUserAddressDto);
      return handleApiResponse(
          'User address update successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to user address update',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

}
