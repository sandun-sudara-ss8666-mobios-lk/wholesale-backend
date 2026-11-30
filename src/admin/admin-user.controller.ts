import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MarketplaceResponse } from 'src/auth/dto/response.dto';
import { AdminJwtGuard } from 'src/auth/guards/admin-jwt.guard';
import { AdminUserService } from './admin-user.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { GetUsersQueryDto } from './dto/get-users-query.dto';
import { GenericFilter } from 'src/utils/generic.filter';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

@Controller('admin-user')
@UseGuards(UnifiedRolesGuard)
export class AdminUserController {
  constructor(private readonly adminUserService: AdminUserService) {}

  @Post('paginated-all')
  @Roles('admin', 'vendor')
  async getAllUsers(@Body() query: GenericFilter) {
    try {
      const payload = await this.adminUserService.getPaginatedAllUsers(query);
      return handleApiResponse(
        'Users retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to retrieve users',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createAdminDto: CreateAdminDto) {
    return this.adminUserService.create(createAdminDto);
  }

  @Get()
  findAll() {
    return this.adminUserService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.adminUserService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateAdminDto: UpdateAdminDto) {
    return this.adminUserService.update(+id, updateAdminDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.adminUserService.remove(+id);
  }
}
