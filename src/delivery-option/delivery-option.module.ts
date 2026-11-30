import { Module } from '@nestjs/common';
import { DeliveryOptionService } from './delivery-option.service';
import { DeliveryOptionController } from './delivery-option.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryOption } from './entities/delivery-option.entity';

@Module({
  imports: [TypeOrmModule.forFeature([DeliveryOption])],
  controllers: [DeliveryOptionController],
  providers: [DeliveryOptionService],
  exports: [DeliveryOptionService],
})
export class DeliveryOptionModule {}
