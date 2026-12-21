import { Module } from '@nestjs/common';
import { MailService } from './mail.service';
import { MailerModule } from '@nestjs-modules/mailer';
import { EmailConfigService } from 'src/email-config/email-config.service';
import { EmailConfigModule } from 'src/email-config/email-config.module';
import { MailController } from './mail.controller';
import { SmsService } from './sms.service';

@Module({
  imports: [
    EmailConfigModule,
    MailerModule.forRootAsync({
      imports: [EmailConfigModule],
      inject: [EmailConfigService],
      useFactory: async (emailConfigService: EmailConfigService) =>
        await emailConfigService.getDefaultMailOptions(),
    }),
  ],
  providers: [MailService, SmsService],
  controllers: [MailController],
  exports: [MailService, SmsService],
})
export class MailModule {}
