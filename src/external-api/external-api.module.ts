import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorModule } from 'src/vendor/vendor.module';
import { ExternalApiController } from './external-api.controller';
import { ExternalApiService } from './external-api.service';
import { SubAdminModule } from 'src/sub_admin/sub_admin.module';

@Module({
  imports: [TypeOrmModule.forFeature([]), VendorModule, SubAdminModule],
  controllers: [ExternalApiController],
  providers: [ExternalApiService],
  exports: [ExternalApiService],
})
export class ExternalApiModule {}
