import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { Shop } from '../shop/entities/shop.entity';
import { Orders } from '../orders/entities/order.entity';
import { CatalogProduct } from '../wholesale/catalog.entity';
import { lockCatalog, syncCatalogStock } from '../wholesale/catalog-stock';
import { CatalogCost, ReportEvent } from './report.entity';
import { event, recordPosition } from './ledger';
import { money } from './finance';

export function central(user: any) {
  return user?.role === 'admin' && user.roleType === 'admin';
}
export function requireCentral(user: any) {
  if (!central(user)) throw new ForbiddenException();
}
function reason(value: any) {
  if (typeof value !== 'string' || !value.trim() || value.length > 1000)
    throw new BadRequestException('Provide a reason (1–1000 characters)');
  return value.trim();
}
function amount(value: any) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value >= 1e13 ||
    money(value) !== value
  )
    throw new BadRequestException('Invalid amount');
  return value;
}
function ref(value: any) {
  if (typeof value !== 'string' || !/^[-A-Za-z0-9_]{1,80}$/.test(value))
    throw new BadRequestException('Provide a unique reference');
  return value;
}

@Injectable()
export class ReportSupport {
  constructor(private db: DataSource) {}
  call(user: any, id: number, b: any) {
    return this.db.transaction(async (m) => {
      const o = await m.findOne(Orders, {
        where: { id },
        relations: ['shop', 'shop.vendor'],
        lock: { mode: 'pessimistic_write' },
      });
      if (!o) throw new NotFoundException();
      if (
        user.role !== 'vendor' ||
        user.roleType !== 'vendor' ||
        Number(user.id) !== o.shop?.vendor?.id
      )
        throw new ForbiddenException();
      if (o.status !== 'PENDING')
        throw new ConflictException(
          'Log the call before confirming or cancelling',
        );
      if (
        !['NO_ANSWER', 'CALL_BACK', 'REACHED', 'DECLINED'].includes(b.outcome)
      )
        throw new BadRequestException('Invalid call outcome');
      if (
        b.follow_up_at != null &&
        (typeof b.follow_up_at !== 'string' ||
          !/(Z|[+-]\d\d:\d\d)$/.test(b.follow_up_at) ||
          !Number.isFinite(Date.parse(b.follow_up_at)))
      )
        throw new BadRequestException('Invalid follow-up timestamp');
      const log = await event(
        m,
        'CALL',
        {
          outcome: b.outcome,
          note: reason(b.note),
          followup: b.follow_up_at
            ? new Date(b.follow_up_at).toISOString()
            : null,
        },
        o,
        user.id,
      );
      return { event_id: log.id, order_id: id };
    });
  }
  hold(user: any, id: number, b: any) {
    requireCentral(user);
    return this.db.transaction(async (m) => {
      if (typeof b.held !== 'boolean')
        throw new BadRequestException('held must be boolean');
      const order = await m.findOne(Orders, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException();
      const note = reason(b.reason);
      const entry = await recordPosition(
        m,
        id,
        b.held ? 'Hold applied' : 'Hold released',
        user.id,
        b.held,
        note,
      );
      return { event_id: entry.id, held: b.held };
    });
  }
  cost(user: any, id: string, b: any) {
    requireCentral(user);
    return this.db.transaction(async (m) => {
      await lockCatalog(m, id);
      const old = await m.findOneBy(CatalogCost, { catalogId: id });
      const unitCost = amount(b.unit_cost),
        reorderLevel = b.reorder_level ?? old?.reorderLevel ?? 0;
      if (!Number.isSafeInteger(reorderLevel) || reorderLevel < 0)
        throw new BadRequestException('Invalid reorder level');
      await m.save(CatalogCost, { catalogId: id, unitCost, reorderLevel });
      await event(
        m,
        'COST',
        {
          catalogId: id,
          before: old?.unitCost ?? null,
          after: unitCost,
          reorderLevel,
          reason: reason(b.reason),
        },
        undefined,
        user.id,
      );
      return {
        catalog_id: id,
        unit_cost: unitCost,
        reorder_level: reorderLevel,
      };
    });
  }
  movement(user: any, id: string, b: any) {
    requireCentral(user);
    return this.db.transaction(async (m) => {
      const c = await lockCatalog(m, id),
        qty = b.quantity;
      if (
        !['RECEIPT', 'ADJUSTMENT', 'RESTOCK'].includes(b.kind) ||
        !Number.isSafeInteger(qty) ||
        !qty ||
        (b.kind !== 'ADJUSTMENT' && qty < 0) ||
        c.stock + qty < 0
      )
        throw new BadRequestException('Invalid stock movement');
      const text = reason(b.reason),
        reference = 'stock:' + ref(b.reference);
      if (c.variants.length) {
        const v = c.variants.find((v) => v.name === b.variant);
        if (!v || v.stock + qty < 0)
          throw new BadRequestException('Invalid variant or quantity');
        v.stock += qty;
      } else if (b.variant)
        throw new BadRequestException('Product has no variants');
      let order: Orders;
      if (b.order_id != null) {
        order = await m.findOne(Orders, {
          where: { id: b.order_id },
          relations: ['shop'],
        });
        if (!order) throw new NotFoundException();
        const lines = await m.findBy(ReportEvent, {
          orderId: order.id,
          kind: 'LINE',
        });
        if (!lines.some((l) => l.detail.catalogId === id))
          throw new BadRequestException('Product does not belong to order');
      }
      if (b.kind === 'RESTOCK' && (!order || order.status !== 'RETURNED'))
        throw new BadRequestException('Restock requires a returned order');
      if (b.kind === 'RESTOCK') {
        const lines = await m.findBy(ReportEvent, {
          orderId: order.id,
          kind: 'LINE',
        });
        const allowed = lines
          .filter(
            (e) =>
              e.detail.catalogId === id &&
              (e.detail.variant ?? null) === (b.variant ?? null),
          )
          .reduce((n, e) => n + e.detail.qty, 0);
        const moves = await m.findBy(ReportEvent, {
          orderId: order.id,
          kind: 'RESTOCK',
        });
        if (
          qty +
            moves
              .filter(
                (e) =>
                  e.detail.catalogId === id &&
                  (e.detail.variant ?? null) === (b.variant ?? null),
              )
              .reduce((n, e) => n + e.detail.qty, 0) >
          allowed
        )
          throw new ConflictException('Exceeds returned quantity');
      }
      if (await m.existsBy(ReportEvent, { reference }))
        throw new ConflictException('Movement reference already used');
      const before = c.stock;
      c.stock += qty;
      await m.save(CatalogProduct, c);
      await syncCatalogStock(m, c);
      const entry = await event(
        m,
        b.kind,
        {
          catalogId: id,
          variant: b.variant ?? null,
          qty,
          before,
          after: c.stock,
          reason: text,
        },
        order,
        user.id,
        reference,
      );
      return { event_id: entry.id, available: c.stock };
    });
  }
  payout(user: any, b: any) {
    requireCentral(user);
    return this.db.transaction(async (m) => {
      const reference = 'payout:' + ref(b.bank_reference);
      if (
        !Number.isSafeInteger(b.shop_id) ||
        !Array.isArray(b.credits) ||
        !b.credits.length ||
        b.credits.length > 500 ||
        !/^[A-Z]{3}$/.test(b.currency)
      )
        throw new BadRequestException('Invalid payout request');
      const shop = await m.findOne(Shop, {
        where: { id: b.shop_id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!shop) throw new NotFoundException();
      const orders = await m.find(Orders, {
        where: { shop: { id: shop.id }, currency: b.currency },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      if (await m.existsBy(ReportEvent, { reference }))
        throw new ConflictException('Bank reference already used');
      const available = new Map<number, number>();
      const events = await m.find(ReportEvent, {
        where: {
          shopId: shop.id,
          currency: b.currency,
          kind: In(['POSITION', 'PAYOUT']),
        },
        order: { id: 'ASC' },
      });
      const paid = new Map<number, number>();
      for (const e of events) {
        if (e.kind === 'POSITION')
          available.set(e.orderId, e.detail.position.available);
        else
          for (const c of [
            ...e.detail.credits,
            ...(e.detail.debits || []).map((d) => ({
              ...d,
              amount: -d.amount,
            })),
          ])
            paid.set(c.order_id, money((paid.get(c.order_id) || 0) + c.amount));
      }
      const ids = new Set<number>();
      let total = 0;
      for (const c of b.credits) {
        if (
          !c ||
          !Number.isSafeInteger(c.order_id) ||
          ids.has(c.order_id) ||
          !orders.some((o) => o.id === c.order_id)
        )
          throw new BadRequestException('Invalid order allocation');
        const n = amount(c.amount);
        if (
          n <= 0 ||
          n >
            money(
              (available.get(c.order_id) || 0) - (paid.get(c.order_id) || 0),
            )
        )
          throw new ConflictException('Allocation exceeds available credit');
        total = money(total + n);
        ids.add(c.order_id);
      }
      const debits = b.debits ?? [];
      if (!Array.isArray(debits) || debits.length > 500)
        throw new BadRequestException('Invalid deductions');
      let deductions = 0;
      for (const d of debits) {
        if (
          !d ||
          !Number.isSafeInteger(d.order_id) ||
          ids.has(d.order_id) ||
          !orders.some((o) => o.id === d.order_id)
        )
          throw new BadRequestException('Invalid deduction order');
        const n = amount(d.amount),
          outstanding = money(
            (paid.get(d.order_id) || 0) - (available.get(d.order_id) || 0),
          );
        if (!n || n > outstanding)
          throw new ConflictException(
            'Deduction exceeds outstanding order debit',
          );
        deductions = money(deductions + n);
        ids.add(d.order_id);
      }
      const released = total;
      total = money(total - deductions);
      if (total <= 0)
        throw new BadRequestException('Transfer amount must be positive');
      const balance = money(
        [...available.values()].reduce((a, n) => a + n, 0) -
          [...paid.values()].reduce((a, n) => a + n, 0),
      );
      if (total > balance)
        throw new ConflictException('Insufficient shop balance');
      const entry = await m.save(
        ReportEvent,
        m.create(ReportEvent, {
          shopId: shop.id,
          currency: b.currency,
          kind: 'PAYOUT',
          reference,
          actor: user.id,
          detail: {
            credits: b.credits.map((c) => ({
              order_id: c.order_id,
              amount: c.amount,
            })),
            debits: debits.map((d) => ({
              order_id: d.order_id,
              amount: d.amount,
            })),
            released,
            deductions,
            amount: total,
            bank_reference: b.bank_reference,
          },
        }),
      );
      return {
        batch: entry.id,
        paid: total,
        currency: b.currency,
        available: money(balance - total),
      };
    });
  }
}
