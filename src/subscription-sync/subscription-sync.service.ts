import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import axios from 'axios';
import { randomUUID } from 'crypto';
import {
  EntityManager,
  In,
  LessThan,
  LessThanOrEqual,
  Repository,
} from 'typeorm';
import { ServiceProvider } from '../service-provider/entities/service-provider.entity';
import { SubscriptionPlan } from '../subscription-plan/entities/subscription-plan.entity';
import {
  SubscriptionSyncDelivery,
  SubscriptionSyncDeliveryStatus,
} from './entities/subscription-sync-delivery.entity';
import {
  SubscriptionSyncEvent,
  SubscriptionSyncEventType,
} from './entities/subscription-sync-event.entity';

const RETRY_INTERVAL_MS = 5 * 60 * 1000;
const PROCESSING_TIMEOUT_MS = 10 * 60 * 1000;
const WEBHOOK_TIMEOUT_MS = 10 * 1000;

@Injectable()
export class SubscriptionSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SubscriptionSyncService.name);
  private timer: NodeJS.Timeout | null = null;
  private processing = false;

  constructor(
    @InjectRepository(SubscriptionSyncDelivery)
    private readonly deliveryRepository: Repository<SubscriptionSyncDelivery>,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.processDueDeliveries();
    }, RETRY_INTERVAL_MS);
    this.timer.unref();
    void this.processDueDeliveries();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async enqueuePlanEvent(
    planId: number,
    eventType: SubscriptionSyncEventType,
    manager: EntityManager,
  ): Promise<SubscriptionSyncEvent> {
    const plan = await manager.getRepository(SubscriptionPlan).findOne({
      where: { id: planId },
    });
    if (!plan) throw new Error(`Subscription plan ${planId} was not found`);

    const eventRepository = manager.getRepository(SubscriptionSyncEvent);
    const deliveryRepository = manager.getRepository(SubscriptionSyncDelivery);
    const providers = await manager.getRepository(ServiceProvider).find({
      where: { webhook_enabled: true },
    });
    const occurredAt = new Date();
    const event = await eventRepository.save(
      eventRepository.create({
        event_id: randomUUID(),
        subscription_plan_id: plan.id,
        plan_version: plan.version,
        event_type: eventType,
        occurred_at: occurredAt,
      }),
    );

    const deliveries = providers
      .filter((provider) => Boolean(provider.webhook_url))
      .map((provider) =>
        deliveryRepository.create({
          sync_event_id: event.id,
          service_provider_id: provider.id,
          webhook_url: provider.webhook_url,
          status: SubscriptionSyncDeliveryStatus.PENDING,
          next_retry_at: occurredAt,
        }),
      );
    if (deliveries.length) await deliveryRepository.save(deliveries);
    return event;
  }

  async processDueDeliveries(): Promise<void> {
    if (this.processing) return;
    this.processing = true;
    try {
      await this.recoverStaleDeliveries();
      const now = new Date();
      const deliveries = await this.deliveryRepository.find({
        where: {
          status: In([
            SubscriptionSyncDeliveryStatus.PENDING,
            SubscriptionSyncDeliveryStatus.FAILED,
          ]),
          next_retry_at: LessThanOrEqual(now),
        },
        relations: ['event', 'service_provider'],
        order: { id: 'ASC' },
        take: 100,
      });

      for (const delivery of deliveries) {
        await this.deliver(delivery);
      }
    } catch (error) {
      this.logger.error(
        'Subscription synchronization worker failed',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.processing = false;
    }
  }

  private async recoverStaleDeliveries(): Promise<void> {
    const staleBefore = new Date(Date.now() - PROCESSING_TIMEOUT_MS);
    await this.deliveryRepository.update(
      {
        status: SubscriptionSyncDeliveryStatus.PROCESSING,
        processing_started_at: LessThan(staleBefore),
      },
      {
        status: SubscriptionSyncDeliveryStatus.FAILED,
        next_retry_at: new Date(),
        processing_started_at: null,
        last_error: 'Recovered after an interrupted delivery attempt',
      },
    );
  }

  private async deliver(delivery: SubscriptionSyncDelivery): Promise<void> {
    const claimed = await this.deliveryRepository
      .createQueryBuilder()
      .update(SubscriptionSyncDelivery)
      .set({
        status: SubscriptionSyncDeliveryStatus.PROCESSING,
        processing_started_at: new Date(),
      })
      .where('id = :id', { id: delivery.id })
      .andWhere('status IN (:...statuses)', {
        statuses: [
          SubscriptionSyncDeliveryStatus.PENDING,
          SubscriptionSyncDeliveryStatus.FAILED,
        ],
      })
      .execute();
    if (!claimed.affected) return;

    const attemptedAt = new Date();
    try {
      const response = await axios.post(
        delivery.webhook_url,
        {
          eventId: delivery.event.event_id,
          type: delivery.event.event_type,
          subscriptionPlanId: delivery.event.subscription_plan_id,
          version: delivery.event.plan_version,
          occurredAt: delivery.event.occurred_at.toISOString(),
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': delivery.service_provider.api_key,
          },
          timeout: WEBHOOK_TIMEOUT_MS,
          validateStatus: () => true,
        },
      );

      if (response.status >= 200 && response.status < 300) {
        await this.deliveryRepository.update(delivery.id, {
          status: SubscriptionSyncDeliveryStatus.DELIVERED,
          attempt_count: delivery.attempt_count + 1,
          last_attempt_at: attemptedAt,
          processing_started_at: null,
          delivered_at: new Date(),
          next_retry_at: null,
          last_response_status: response.status,
          last_error: null,
        });
        return;
      }

      await this.markFailed(
        delivery,
        attemptedAt,
        `Webhook returned HTTP ${response.status}`,
        response.status,
      );
    } catch (error) {
      await this.markFailed(
        delivery,
        attemptedAt,
        error instanceof Error ? error.message : String(error),
        null,
      );
    }
  }

  private async markFailed(
    delivery: SubscriptionSyncDelivery,
    attemptedAt: Date,
    message: string,
    responseStatus: number | null,
  ): Promise<void> {
    await this.deliveryRepository.update(delivery.id, {
      status: SubscriptionSyncDeliveryStatus.FAILED,
      attempt_count: delivery.attempt_count + 1,
      last_attempt_at: attemptedAt,
      processing_started_at: null,
      next_retry_at: new Date(Date.now() + RETRY_INTERVAL_MS),
      last_response_status: responseStatus,
      last_error: message.slice(0, 4000),
    });
  }
}
