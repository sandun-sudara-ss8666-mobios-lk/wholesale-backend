import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpStatus,
  Res,
  UseGuards,
} from '@nestjs/common';
import { RefundRequestService } from './refund_request.service';
import { CreateRefundRequestDto } from './dto/create-refund_request.dto';
import { UpdateRefundRequestDto } from './dto/update-refund_request.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { CurrentUser } from 'src/auth/decorators/user.decorator';

@Controller('refund-request')
@UseGuards(UnifiedRolesGuard)
export class RefundRequestController {
  constructor(private readonly refundRequestService: RefundRequestService) {}

  @Post('create')
  @Roles('admin', 'vendor', 'user')
  async create(@Body() createRefundRequestDto: CreateRefundRequestDto, @CurrentUser() user: any) {
    try {
      const payload = await this.refundRequestService.create(
        createRefundRequestDto,
        user
      );
      return handleApiResponse(
        'Refund request created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to create refund request',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('list')
  @Roles('admin', 'vendor', 'user')
  async list(@Body() createRefundRequestDto: CreateRefundRequestDto) {
    try {
      const payload = await this.refundRequestService.list(
        createRefundRequestDto,
      );
      return handleApiResponse(
        'Refund requests fetched successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to fetch refund requests',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('export')
  @Roles('admin', 'vendor')
  async exportRefundsToExcel(
    @Body() createRefundRequestDto: CreateRefundRequestDto,
    @Res() res: any
  ) {
    try {
      const payload = await this.refundRequestService.exportRefundsToExcel(
        createRefundRequestDto,
        res
      );
      return handleApiResponse(
        'Refund requests exported successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to export refund requests',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('view')
  @Roles('admin', 'vendor', 'user')
  async view(@Body('id') id: number) {
    try {
      const payload = await this.refundRequestService.view(id);
      return handleApiResponse(
        'Refund request fetched successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to fetch refund request',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('status/update')
  @Roles('admin', 'vendor')
  async updateStatus(@Body() createRefundRequestDto: CreateRefundRequestDto, @CurrentUser() user: any) {
    try {
      const payload = await this.refundRequestService.updateStatus(
        createRefundRequestDto,
        user
      );
      return handleApiResponse(
        'Refund request status updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to update refund request status',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Get()
  findAll() {
    return this.refundRequestService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.refundRequestService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateRefundRequestDto: UpdateRefundRequestDto,
  ) {
    return this.refundRequestService.update(+id, updateRefundRequestDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.refundRequestService.remove(+id);
  }
}
