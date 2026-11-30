import { Module } from '@nestjs/common';
import { BillingAddressService } from './billing-address.service';
import { BillingAddressController } from './billing-address.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BillingAddress } from './entities/billing-address.entity';

@Module({
  imports: [TypeOrmModule.forFeature([BillingAddress])],
  controllers: [BillingAddressController],
  providers: [BillingAddressService],
})
export class BillingAddressModule {}
