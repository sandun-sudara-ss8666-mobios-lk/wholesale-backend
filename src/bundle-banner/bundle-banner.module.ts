import { Module } from '@nestjs/common';
import { BundleBannerService } from './bundle-banner.service';
import { BundleBannerController } from './bundle-banner.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BundleBanner } from './entities/bundle-banner.entity';

@Module({
  imports: [TypeOrmModule.forFeature([BundleBanner])],
  controllers: [BundleBannerController],
  providers: [BundleBannerService],
})
export class BundleBannerModule {}
