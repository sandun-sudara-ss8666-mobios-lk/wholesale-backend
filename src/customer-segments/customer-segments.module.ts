import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Shop } from '../shop/entities/shop.entity';
import { CustomerSegmentRule } from './customer-segment-rule.entity';
import { CustomerSegmentsController } from './customer-segments.controller';
import { CustomerSegmentsService } from './customer-segments.service';

@Module({
  imports: [TypeOrmModule.forFeature([Shop, CustomerSegmentRule])],
  controllers: [CustomerSegmentsController],
  providers: [CustomerSegmentsService],
})
export class CustomerSegmentsModule {}
