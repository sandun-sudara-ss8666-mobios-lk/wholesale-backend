import { Module } from '@nestjs/common';
import { VendorReviewService } from './vendor-review.service';
import { VendorReviewController } from './vendor-review.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorReview } from './entities/vendor-review.entity';
import { User } from 'src/user/entities/user.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';

@Module({
  imports: [TypeOrmModule.forFeature([VendorReview, User, Vendor])],
  controllers: [VendorReviewController],
  providers: [VendorReviewService],
  exports: [VendorReviewService],
})
export class VendorReviewModule {}
