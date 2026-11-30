import { Module } from '@nestjs/common';
import { ConfigurationService } from './configuration.service';
import { ConfigModule } from '@nestjs/config';

@Module({
  providers: [ConfigurationService],
  exports: [ConfigurationService],
  imports: [
    ConfigModule.forRoot({
      envFilePath: '.env',
      cache: true,
      isGlobal: true,
    }),
  ],
})
export class ConfigurationModule {}
