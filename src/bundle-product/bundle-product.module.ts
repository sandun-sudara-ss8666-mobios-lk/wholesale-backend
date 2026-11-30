import { Module } from '@nestjs/common';
import { BundleProductService } from './bundle-product.service';
import { BundleProductController } from './bundle-product.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BundleProduct } from './entities/bundle-product.entity';

@Module({
  imports: [TypeOrmModule.forFeature([BundleProduct])],
  controllers: [BundleProductController],
  providers: [BundleProductService],
})
export class BundleProductModule {}
