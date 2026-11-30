import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionSyncDelivery } from './entities/subscription-sync-delivery.entity';
import { SubscriptionSyncEvent } from './entities/subscription-sync-event.entity';
import { SubscriptionSyncService } from './subscription-sync.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SubscriptionSyncEvent, SubscriptionSyncDelivery]),
  ],
  providers: [SubscriptionSyncService],
  exports: [SubscriptionSyncService],
})
export class SubscriptionSyncModule {}
