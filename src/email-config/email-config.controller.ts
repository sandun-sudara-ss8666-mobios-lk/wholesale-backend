import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpStatus,
} from '@nestjs/common';
import { EmailConfigService } from './email-config.service';
import { CreateEmailConfigDto } from './dto/create-email-config.dto';
import { UpdateEmailConfigDto } from './dto/update-email-config.dto';
import { EmailConfig } from './entities/email-config.entity';
import { Public } from 'src/auth/decorators/public.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';

@Controller('email-config')
export class EmailConfigController {
  constructor(private readonly emailConfigService: EmailConfigService) {}

  @Public()
  @Post('create')
  async createEmailConfig(@Body() dto: CreateEmailConfigDto) {
    try {
      const payload = await this.emailConfigService.createEmailConfig(dto);
      return handleApiResponse(
        'Email config created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to create email config',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('list')
  async getAllEmailConfigs() {
    try {
      const payload = await this.emailConfigService.getAllEmailConfigs();
      return handleApiResponse(
        'Email config fetch successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch email config',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('update')
  async updateEmailConfig(@Body('id') id: number, @Body() dto: UpdateEmailConfigDto) {
    try {
      const payload = await this.emailConfigService.updateEmailConfig(id, dto);
      return handleApiResponse(
        'Email config updated successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to update email config',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('delete')
  async deleteEmailConfig(@Body('id') id: number) {
    try {
      const payload = await this.emailConfigService.deleteEmailConfig(id);
      return handleApiResponse(
        'Email config deleted successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to delete email config',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createEmailConfigDto: CreateEmailConfigDto) {
    return this.emailConfigService.create(createEmailConfigDto);
  }

  @Get()
  findAll() {
    return this.emailConfigService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.emailConfigService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateEmailConfigDto: UpdateEmailConfigDto,
  ) {
    return this.emailConfigService.update(+id, updateEmailConfigDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.emailConfigService.remove(+id);
  }
}
