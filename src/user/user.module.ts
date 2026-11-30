import { Module } from '@nestjs/common';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { User } from './entities/user.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserGuestController } from './user-guest.controller';
import { UserGuestService } from './user-guest.service';
import { MailModule } from 'src/mail/mail.module';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Vendor]),
    MailModule,
    // Register JwtModule directly to avoid circular dep with AuthModule
    // (AuthModule imports UserModule, so UserModule cannot import AuthModule)
    JwtModule.register({}),
    ConfigModule,
  ],
  controllers: [UserController, UserGuestController],
  providers: [UserService, UserGuestService],
  exports: [UserService, UserGuestService],
})
export class UserModule {}
