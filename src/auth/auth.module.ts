import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AdminRoleModule } from 'src/admin-role/admin-role.module';
import { AdminModule } from 'src/admin/admin.module';
import { ConfigurationModule } from 'src/configuration/configuration.module';
import { VendorModule } from 'src/vendor/vendor.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PermissionSeederService } from './permission-seeder.service';
import { AdminJwtStrategy } from './strategy/admin-jwt.strategy';
import { LocalStrategy } from './strategy/local.strategy';
import { VendorJwtStrategy } from './strategy/vendor-jwt.strategy';
import { UserModule } from 'src/user/user.module';
import { UserJwtStrategy } from './strategy/user-jwt.strategy';
import { GuestJwtStrategy } from './strategy/guest-jwt.strategy';
import { ProductTypeModule } from '../product-type/product-type.module';
import { ProductTypeService } from '../product-type/product-type.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductType } from '../product-type/entities/product-type.entity';
import { MailModule } from 'src/mail/mail.module';
import { DeliveryOptionModule } from 'src/delivery-option/delivery-option.module';
import { SubAdminModule } from 'src/sub_admin/sub_admin.module';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { ExternalUserJwtStrategy } from './strategy/external_user-jwt.strategy';
import { SubVendorsModule } from 'src/sub_vendors/sub_vendors.module';
import { ExternalUserModule } from 'src/external-user/external-user.module';
import { DistrictModule } from 'src/district/district.module';
import { EmailConfigModule } from 'src/email-config/email-config.module';
import { VendorGasStrategy } from './strategy/vendor-gas.strategy';

@Module({
  imports: [
    TypeOrmModule.forFeature([ProductType, BundlePackage]),
    ConfigurationModule,
    AdminModule,
    ProductTypeModule,
    VendorModule,
    UserModule,
    AdminRoleModule,
    MailModule,
    DeliveryOptionModule,
    SubAdminModule,
    SubVendorsModule,
    ExternalUserModule,
    DistrictModule,
    EmailConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('ADMIN_JWT_SECRET'),
        signOptions: {
          expiresIn: `${configService.get<string>(
            'ADMIN_ACCESS_TOKEN_VALIDITY_DURATION_IN_SEC',
          )}s`,
        },
      }),
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('SELLER_JWT_SECRET'),
        signOptions: {
          expiresIn: `${configService.get<string>(
            'SELLER_ACCESS_TOKEN_VALIDITY_DURATION_IN_SEC',
          )}s`,
        },
      }),
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('USER_JWT_SECRET'),
        signOptions: {
          expiresIn: `${configService.get<string>(
            'USER_ACCESS_TOKEN_VALIDITY_DURATION_IN_SEC',
          )}s`,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    ProductTypeService,
    LocalStrategy,
    AdminJwtStrategy,
    VendorJwtStrategy,
    UserJwtStrategy,
    ExternalUserJwtStrategy,
    GuestJwtStrategy,
    PermissionSeederService,
    VendorGasStrategy,
  ],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
