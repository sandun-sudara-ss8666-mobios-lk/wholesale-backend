import { Module } from '@nestjs/common';
import { KoombiyoService } from './koombiyo.service';
import { ConfigurationModule } from 'src/configuration/configuration.module';
import { KoombiyoController } from './koombiyo.controller';

@Module({
  imports: [ConfigurationModule],
  controllers: [KoombiyoController],
  providers: [KoombiyoService],
  exports: [KoombiyoService],
})
export class IntegrationsModule {}
