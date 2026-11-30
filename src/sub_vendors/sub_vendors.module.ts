import { Module } from '@nestjs/common';
import { SubVendorsService } from './sub_vendors.service';
import { SubVendorsController } from './sub_vendors.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubVendor } from './entities/sub_vendor.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Shop } from 'src/shop/entities/shop.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SubVendor, Vendor, Shop])],
  controllers: [SubVendorsController],
  providers: [SubVendorsService],
  exports: [SubVendorsService],
})
export class SubVendorsModule {}
