// src/mail/mail.controller.ts
import { Body, Controller, Post } from '@nestjs/common';
import { MailService } from './mail.service';

@Controller('email')
export class MailController {
  constructor(private readonly mailService: MailService) {}

  @Post('send-custom')
  async sendCustomEmail(
    @Body() body: { email: string; name: string; title: string; message: string; note: string },
  ) {
    await this.mailService.sendCustomEmail(
      { email: body.email, name: body.name },
      body.title,
      body.message,
      body.note,
    );
    return { message: 'Custom email sent' };
  }
}
