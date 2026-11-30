import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Patch,
  Post, Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Public } from 'src/auth/decorators/public.decorator';
import { MarketplaceResponse } from 'src/auth/dto/response.dto';
import { UserJwtGuard } from 'src/auth/guards/user-jwt.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { RegisterUserrDto } from './dto/register-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserService } from './user.service';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import {CreateShopDto} from "../shop/dto/create-shop.dto";
import { ChangePasswordDto } from './dto/change-password.dto';
import { STATUS } from 'src/utils/types';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Public()
  @Post('register')
  async createUser(@Body() registerUserDto: RegisterUserrDto) {
    try {
      const payload = await this.userService.createUser(registerUserDto);
      return handleApiResponse(
        'User created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to create user',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('update')
  async updateUser(@Body() updateUserDto: UpdateUserDto) {
    try {
      const payload = await this.userService.updateUser(updateUserDto);
      return handleApiResponse(
        'User updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to update user',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('view')
  async viewUser(@Body('id') id: number) {
    try {
      const payload = await this.userService.viewUser(id);
      return handleApiResponse(
        'User fetch successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch user',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('change-password')
  async changePassword(@Body() changePasswordDto: ChangePasswordDto) {
    try {
      const payload = await this.userService.changePassword(changePasswordDto);
      return handleApiResponse(
        'Password changed successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to change password',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('status/update')
  async usertStatusUpdate(
    @Body('id') id: number,
    @Body('status') status: STATUS,
  ) {
    try {
      const payload = await this.userService.usertStatusUpdate(id, status);
      return handleApiResponse(
        'User updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to update user',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @UseGuards(UserJwtGuard)
  @Get('protected')
  userProtectedRoute() {
    return 'User Protected Route';
  }

  @Post()
  create(@Body() createUserDto: CreateUserDto) {
    return this.userService.create(createUserDto);
  }


  @Post('list')
  async listCustomer(
      @Req() req: any,
      @Body() createUserDto: CreateUserDto,
  ): Promise<any> {
    try {
      const payload = await this.userService.listCustomer(
          createUserDto
      );
      return handleApiResponse(
          'Users list successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.error('Error listing users:', error);
      return handleApiResponse(
          'Failed to list users',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }

  }

  @Post('export')
  async exportCustomersToExcel(
      @Res() res: any,
      @Body() createUserDto: CreateUserDto,
  ): Promise<any> {
    try {
      const payload = await this.userService.exportCustomersToExcel(
          createUserDto,
          res
      );
      return handleApiResponse(
          'Users list export successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.error('Error exporting users:', error);
      return handleApiResponse(
          'Failed to export users',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }

  }

  @Get('captcha')
  async captcha(
      @Req() req: any,
  ): Promise<any> {
    try {
      const payload = await this.userService.generateCaptcha(null);
      return handleApiResponse(
          'captcha view successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.error('Error view captcha:', error);
      return handleApiResponse(
          'Failed to view captcha',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }

  }

  @Post('captcha/validate')
  async validate(
      @Req() req: any,
      @Body('captchaId') captchaId: string, @Body('captchaText') captchaText: string,
  ): Promise<any> {
    try {
      const payload = await this.userService.validateCaptcha(captchaId,captchaText);
      return handleApiResponse(
          'captcha validate successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.error('Error captcha validate:', error);
      return handleApiResponse(
          'Failed to captcha validate',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }

  }

  @Get()
  findAll() {
    return this.userService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.userService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    return this.userService.update(+id, updateUserDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.userService.remove(+id);
  }
}
