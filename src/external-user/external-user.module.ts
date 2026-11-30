import { Module } from '@nestjs/common';
import { ExternalUserService } from './external-user.service';
import { ExternalUserController } from './external-user.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExternalUser } from './entities/external-user.entity';
import { ConfigurationModule } from 'src/configuration/configuration.module';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    TypeOrmModule.forFeature([ExternalUser]),
    ConfigurationModule,
    JwtModule.register({}),
  ],
  controllers: [ExternalUserController],
  providers: [ExternalUserService],
  exports: [ExternalUserService],
})
export class ExternalUserModule {}
