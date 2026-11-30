import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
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
  Res,
} from '@nestjs/common';
import { QuotationRequestsService } from './quotation-requests.service';
import { CreateQuotationRequestDto } from './dto/create-quotation-request.dto';
import { UpdateQuotationRequestDto } from './dto/update-quotation-request.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';

@UseGuards(WholesaleManagementGuard)
@Controller('quotation-requests')
@UseGuards(UnifiedRolesGuard)
export class QuotationRequestsController {
  constructor(
    private readonly quotationRequestsService: QuotationRequestsService,
  ) {}

  @Post('create')
  @Roles('admin', 'vendor', 'user')
  async create(@Body() createQuotationRequestDto: CreateQuotationRequestDto) {
    try {
      const payload = await this.quotationRequestsService.create(
        createQuotationRequestDto,
      );
      return handleApiResponse(
        'Quotation request created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to create quotation request',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('view')
  @Roles('admin', 'vendor', 'user')
  async view(@Body() createQuotationRequestDto: CreateQuotationRequestDto) {
    try {
      const payload = await this.quotationRequestsService.view(
        createQuotationRequestDto,
      );
      return handleApiResponse(
        'Quotation request view successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to create quotation request',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('list')
  @Roles('admin', 'vendor', 'user')
  async list(@Body() createQuotationRequestDto: CreateQuotationRequestDto) {
    try {
      const payload = await this.quotationRequestsService.list(
        createQuotationRequestDto,
      );
      return handleApiResponse(
        'Quotation request list successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to list quotation request',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('export')
  @Roles('admin', 'vendor', 'user')
  async exportQuotationRequestsToExcel(
    @Body() createQuotationRequestDto: CreateQuotationRequestDto,
    @Res() res: any
  ) {
    try {
      const payload = await this.quotationRequestsService.exportQuotationRequestsToExcel(
        createQuotationRequestDto,
        res,
      );
      return handleApiResponse(
        'Quotation requests exported successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to export quotation requests',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }


  @Post('approve')
  @Roles('admin', 'vendor', 'user')
  async approve(@Body() createQuotationRequestDto: CreateQuotationRequestDto) {
    try {
      const payload = await this.quotationRequestsService.approve(
          createQuotationRequestDto,
      );
      return handleApiResponse(
          'Quotation request product approved successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to approve quotation request product',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }
  @Post('reject')
  @Roles('admin', 'vendor', 'user')
  async reject(@Body() createQuotationRequestDto: CreateQuotationRequestDto) {
    try {
      const payload = await this.quotationRequestsService.reject(
          createQuotationRequestDto,
      );
      return handleApiResponse(
          'Quotation request product rejected successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to rejected quotation request product',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @Post('update')
  @Roles('admin', 'vendor', 'user')
  async update(@Body() createQuotationRequestDto: CreateQuotationRequestDto) {
    try {
      const payload = await this.quotationRequestsService.update(
          createQuotationRequestDto,
      );
      return handleApiResponse(
          'Quotation request updated successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to update quotation request',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @Post('message/send')
  @Roles('admin', 'vendor', 'user')
  async sendMessage(@Body() createQuotationRequestDto: CreateQuotationRequestDto) {
    try {
      const payload = await this.quotationRequestsService.sendMessage(
          createQuotationRequestDto,
      );
      return handleApiResponse(
          'Message sent successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to send message',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @Post('message/get')
  @Roles('admin', 'vendor', 'user')
  async getMessage(@Body() createQuotationRequestDto: CreateQuotationRequestDto) {
    try {
      const payload = await this.quotationRequestsService.getMessage(
          createQuotationRequestDto,
      );
      return handleApiResponse(
          'Message sent successfully',
          HttpStatus.CREATED,
          payload,
          null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
          'Failed to send message',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
      );
    }
  }

  @Get()
  @Roles('admin', 'vendor', 'user')
  findAll() {
    return this.quotationRequestsService.findAll();
  }

}
