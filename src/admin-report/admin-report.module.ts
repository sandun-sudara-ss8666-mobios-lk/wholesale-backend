import { Module } from '@nestjs/common';
import { AdminReportService } from './admin-report.service';
import { AdminReportController } from './admin-report.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Orders } from 'src/orders/entities/order.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Orders])],
  controllers: [AdminReportController],
  providers: [AdminReportService],
})
export class AdminReportModule {}
