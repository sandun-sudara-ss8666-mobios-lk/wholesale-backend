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
import { CronService } from './cron.service';
import { CreateCronDto } from './dto/create-cron.dto';
import { UpdateCronDto } from './dto/update-cron.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';

@Controller('cron')
export class CronController {
  constructor(private readonly cronService: CronService) {}

  @Post('expire-subscription-packages')
  async expireSubscriptionsByCron() {
    try {
      const payload = await this.cronService.expireSubscriptionsByCron();
      return handleApiResponse(
        'Successfully expired subscription packages',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to expire subscription packages',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('expire-bundle-packages')
  async expireBundlePackages() {
    try {
      const payload = await this.cronService.expireBundlePackages();
      return handleApiResponse(
        'Successfully expired bundle packages',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to expire bundle packages',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('send-payment-reminder-emails')
  async sendPaymentReminderEmails() {
    try {
      const payload = await this.cronService.sendPaymentReminderEmails();
      return handleApiResponse(
        'Successfully sent payment reminder emails',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to send payment reminder emails',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createCronDto: CreateCronDto) {
    return this.cronService.create(createCronDto);
  }

  @Get()
  findAll() {
    return this.cronService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.cronService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateCronDto: UpdateCronDto) {
    return this.cronService.update(+id, updateCronDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.cronService.remove(+id);
  }
}
