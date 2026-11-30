import { Module } from '@nestjs/common';
import { MailService } from './mail.service';
import { MailerModule } from '@nestjs-modules/mailer';
import { ConfigurationModule } from 'src/configuration/configuration.module';
import { ConfigurationService } from 'src/configuration/configuration.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailConfig } from 'src/email-config/entities/email-config.entity';
import { EmailConfigService } from 'src/email-config/email-config.service';
import { EmailConfigModule } from 'src/email-config/email-config.module';
import { MailController } from './mail.controller';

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
  providers: [MailService],
  controllers: [MailController],
  exports: [MailService],
})
export class MailModule {}
