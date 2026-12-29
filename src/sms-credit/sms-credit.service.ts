import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { Vendor } from '../vendor/entities/vendor.entity';
import { SmsCreditAllocation, SmsCreditSource, SmsCreditTransaction } from './entities/sms-credit.entity';
import { AdminAllocationDto } from './dto/sms-credit.dto';
import * as dayjs from 'dayjs';

@Injectable()
export class SmsCreditService {
  constructor(private readonly db: DataSource) {}

  private async eligible(tx: any, vendorId: number) {
    const vendor = await tx.findOne(Vendor, { where: { id: vendorId }, relations: ['subscriptionPlan'] });
    if (!vendor) throw new NotFoundException('Reseller not found');
    const plan: any = vendor.subscriptionPlan;
    const validUntil = vendor.billing_date && plan
      ? dayjs(vendor.billing_date).add(Number(plan.subscription_days || 0) + Number(plan.grace_period_days || 0), 'day')
      : null;
    if (!plan?.sms_notifications_enabled || (validUntil && dayjs().isAfter(validUntil))) return { vendor, allowed: false };
    return { vendor, allowed: true };
  }

  async allocate(vendorId: number, source: SmsCreditSource, reference: string, credits: number, expiresAt: Date, reason?: string, manager?: EntityManager) {
    if (!Number.isSafeInteger(credits) || credits <= 0) throw new BadRequestException('Credits must be a positive integer');
    const run = async (tx: EntityManager) => {
      const duplicate = await tx.findOne(SmsCreditTransaction, { where: { vendorId, eventReference: reference, type: 'ALLOCATION' } });
      if (duplicate) return { duplicate: true };
      const allocation = tx.create(SmsCreditAllocation, {
        vendorId, source, purchaseReference: reference, allocatedCredits: credits,
        remainingCredits: credits, allocatedAt: new Date(), expiresAt,
      });
      const saved = await tx.save(allocation);
      await tx.save(tx.create(SmsCreditTransaction, {
        vendorId, allocationId: saved.id, type: 'ALLOCATION', credits,
        eventReference: reference, reason: reason || (source === 'SUBSCRIPTION' ? 'Subscription activation or renewal' : 'Bundle purchase'),
      }));
      return saved;
    };
    return manager ? run(manager) : this.db.transaction(run);
  }

  async allocateSubscription(vendorId: number, reference: string, credits: number, validDays: number) {
    return this.allocate(vendorId, 'SUBSCRIPTION', reference, credits, dayjs().add(validDays, 'day').toDate());
  }

  async allocateBundle(vendorId: number, reference: string, credits: number, validDays: number) {
    return this.allocate(vendorId, 'BUNDLE', reference, credits, dayjs().add(validDays, 'day').toDate());
  }

  async dashboard(vendorId: number) {
    return this.db.transaction(async tx => {
      const eligibility = await this.eligible(tx, vendorId);
      const rows = await tx.find(SmsCreditAllocation, { where: { vendorId }, order: { expiresAt: 'ASC' } });
      const now = new Date();
      for (const row of rows.filter(item => item.remainingCredits > 0 && item.expiresAt <= now)) {
        const expired = row.remainingCredits;
        row.remainingCredits = 0;
        await tx.save(row);
        if (!await tx.existsBy(SmsCreditTransaction, { vendorId, eventReference: `EXPIRE:${row.id}` })) {
          await tx.save(tx.create(SmsCreditTransaction, { vendorId, allocationId: row.id, type: 'EXPIRATION', credits: expired, eventReference: `EXPIRE:${row.id}`, reason: 'Credit allocation expired' }));
        }
      }
      const valid = rows.filter(row => row.remainingCredits > 0 && row.expiresAt > now);
      const balance = valid.reduce((sum, row) => sum + row.remainingCredits, 0);
      const latestAllocation = valid.slice().sort((a, b) => b.allocatedAt.getTime() - a.allocatedAt.getTime())[0];
      const cycleRows = latestAllocation ? valid.filter(row => row.allocatedAt >= latestAllocation.allocatedAt) : [];
      const allocated = cycleRows.reduce((sum, row) => sum + row.allocatedCredits, 0);
      const cycleBalance = cycleRows.reduce((sum, row) => sum + row.remainingCredits, 0);
      const plan: any = eligibility.vendor.subscriptionPlan;
      return {
        enabled: Boolean(eligibility.allowed),
        eligible: eligibility.allowed,
        balance, allocated, consumed: Math.max(0, allocated - cycleBalance),
        threshold: Number(plan?.sms_warning_threshold ?? 20),
        priceCents: plan?.sms_price_cents ?? null,
        allocations: valid.map(row => ({ source: row.source, allocated: row.allocatedCredits, remaining: row.remainingCredits, expiresAt: row.expiresAt })),
      };
    });
  }

  async consume(vendorId: number, eventReference: string, send: () => Promise<{ sent: boolean; reason?: string }>) {
    let allocationId: number | null = null;
    await this.db.transaction(async tx => {
      const duplicate = await tx.findOne(SmsCreditTransaction, { where: { vendorId, eventReference, type: In(['DEDUCTION', 'REFUND']) } });
      if (duplicate) throw new ConflictException('SMS event was already processed');
      const eligibility = await this.eligible(tx, vendorId);
      if (!eligibility.allowed) throw new BadRequestException('SMS notifications are not enabled for this reseller');
      const rows = await tx.createQueryBuilder(SmsCreditAllocation, 'allocation')
        .setLock('pessimistic_write')
        .where('allocation.vendorId = :vendorId', { vendorId })
        .andWhere('allocation.remainingCredits > 0')
        .andWhere('allocation.expiresAt > :now', { now: new Date() })
        .orderBy('allocation.expiresAt', 'ASC').getMany();
      const allocation = rows[0];
      if (!allocation) throw new BadRequestException('SMS credit balance is exhausted');
      allocation.remainingCredits -= 1;
      await tx.save(allocation);
      allocationId = allocation.id;
    });
    const result = await send();
    if (result.sent) {
      await this.db.manager.save(SmsCreditTransaction, { vendorId, allocationId, type: 'DEDUCTION', credits: 1, eventReference, reason: 'Gateway accepted notification' });
      return result;
    }
    if (result.reason === 'SMS_UNKNOWN') {
      await this.db.manager.save(SmsCreditTransaction, { vendorId, allocationId, type: 'DEDUCTION', credits: 1, eventReference, reason: 'Gateway outcome unknown; credit retained' });
      return result;
    }
    await this.db.transaction(async tx => {
      const allocation = await tx.findOne(SmsCreditAllocation, { where: { id: allocationId! } });
      if (allocation) { allocation.remainingCredits += 1; await tx.save(allocation); }
      await tx.save(tx.create(SmsCreditTransaction, { vendorId, allocationId, type: 'REFUND', credits: 1, eventReference, reason: result.reason || 'Gateway rejected notification' }));
    });
    return result;
  }

  async allocateForAdmin(vendorId: number, dto: AdminAllocationDto) {
    const end = dayjs().add(365, 'day').toDate();
    return this.allocate(vendorId, 'ADMIN', `ADMIN:${vendorId}:${Date.now()}`, dto.credits, end, dto.reason);
  }

  async ledger(vendorId: number, page = 1, limit = 50) {
    const [items, total] = await this.db.manager.findAndCount(SmsCreditTransaction, { where: { vendorId }, order: { created_datetime: 'DESC' }, skip: (page - 1) * limit, take: limit });
    return { items, total, page, limit };
  }

  async adminBalances() {
    const rows = await this.db.manager.find(SmsCreditAllocation, { order: { vendorId: 'ASC', expiresAt: 'ASC' } });
    return [...new Set(rows.map(row => row.vendorId))].map(vendorId => {
      const valid = rows.filter(row => row.vendorId === vendorId && row.remainingCredits > 0 && row.expiresAt > new Date());
      const allocated = valid.reduce((sum, row) => sum + row.allocatedCredits, 0);
      const balance = valid.reduce((sum, row) => sum + row.remainingCredits, 0);
      return { vendorId, allocated, balance, consumed: Math.max(0, allocated - balance), allocations: valid };
    });
  }
}
