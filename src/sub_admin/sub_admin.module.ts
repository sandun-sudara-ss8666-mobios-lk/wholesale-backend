import { Module } from '@nestjs/common';
import { SubAdminService } from './sub_admin.service';
import { SubAdminController } from './sub_admin.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubAdmin } from './entities/sub_admin.entity';
import { Admin } from 'src/admin/entities/admin.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SubAdmin, Admin, Vendor])],
  controllers: [SubAdminController],
  providers: [SubAdminService],
  exports: [SubAdminService],
})
export class SubAdminModule {}
