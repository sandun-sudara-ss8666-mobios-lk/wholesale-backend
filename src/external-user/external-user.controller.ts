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
import { ExternalUserService } from './external-user.service';
import { CreateExternalUserDto } from './dto/create-external-user.dto';
import { UpdateExternalUserDto } from './dto/update-external-user.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';

@Controller('external-user')
export class ExternalUserController {
  constructor(private readonly externalUserService: ExternalUserService) {}

  @Post('create')
  async create(
    @Body('name') name: string,
    @Body('email') email: string,
    @Body('password') password: string,
  ) {
    try {
      const payload = await this.externalUserService.create(
        name,
        email,
        password,
      );
      return handleApiResponse(
        'External user created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to create external user',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('auth')
  async login(
    @Body('name') name: string,
    @Body('email') email: string,
    @Body('password') password: string,
  ) {
    try {
      const payload = await this.externalUserService.login(email, password);
      return handleApiResponse(
        'External user got authentication key successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to get authentication key',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('refresh-token')
  async refreshToken(@Body('refresh_token') refreshToken: string) {
    try {
      const payload =
        await this.externalUserService.refreshAccessToken(refreshToken);
      return handleApiResponse(
        'Access token refreshed successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to refresh token',
        HttpStatus.UNAUTHORIZED,
        null,
        error,
      );
    }
  }

  @UseGuards(UnifiedRolesGuard)
  @Roles('external_user')
  @Get('protected')
  externalUserProtectedRoute() {
    return 'External User Protected Route';
  }

  @Get()
  findAll() {
    return this.externalUserService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.externalUserService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateExternalUserDto: UpdateExternalUserDto,
  ) {
    return this.externalUserService.update(+id, updateExternalUserDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.externalUserService.remove(+id);
  }
}
