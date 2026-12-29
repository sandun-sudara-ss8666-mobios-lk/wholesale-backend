import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsCreditAllocation, SmsCreditTransaction } from './entities/sms-credit.entity';
import { SmsCreditController } from './sms-credit.controller';
import { SmsCreditService } from './sms-credit.service';

@Module({
  imports: [TypeOrmModule.forFeature([SmsCreditAllocation, SmsCreditTransaction])],
  controllers: [SmsCreditController],
  providers: [SmsCreditService],
  exports: [SmsCreditService],
})
export class SmsCreditModule {}
