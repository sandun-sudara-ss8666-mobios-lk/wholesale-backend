import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Shop } from '../shop/entities/shop.entity';
import { CustomerSegmentRule } from './customer-segment-rule.entity';
import { DEFAULT_RULES, matchingSegment, SegmentRule, SEGMENTS, validateRules } from './segment-rules';

type CustomerRow = {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  user_type: string;
  last30Count: number;
  last30Spend: number;
  monthCount: number;
  allCount: number;
  monthSpend: number;
  allSpend: number;
  lastActive: Date | null;
  segment: string;
};

@Injectable()
export class CustomerSegmentsService {
  constructor(
    @InjectRepository(Shop) private readonly shops: Repository<Shop>,
    @InjectRepository(CustomerSegmentRule) private readonly storedRules: Repository<CustomerSegmentRule>,
  ) {}

  private async shopFor(actor: any): Promise<Shop> {
    if (actor?.roleType === 'sub-vendor') throw new ForbiddenException('Shop owner access required');
    const vendorId = Number(actor?.id);
    if (!Number.isSafeInteger(vendorId) || vendorId < 1) throw new ForbiddenException('Vendor shop required');
    const shop = await this.shops.findOne({ where: { vendor: { id: vendorId }, is_deleted: false }, relations: ['vendor'] });
    if (!shop) throw new NotFoundException('Vendor shop not found');
    return shop;
  }

  private async rulesFor(shopId: number): Promise<SegmentRule[]> {
    const stored = await this.storedRules.find({ where: { shopId } });
    return SEGMENTS.map((segment) => {
      const rule = stored.find((item) => item.segment === segment);
      if (!rule) return { ...DEFAULT_RULES.find((item) => item.segment === segment) } as SegmentRule;
      return {
        segment,
        frequencyMin: rule.frequencyMin === null ? null : Number(rule.frequencyMin),
        frequencyMax: rule.frequencyMax === null ? null : Number(rule.frequencyMax),
        frequencyPeriod: rule.frequencyPeriod === 'MONTH' ? 'LAST_30_DAYS' : rule.frequencyPeriod,
        spendMin: rule.spendMin === null ? null : Number(rule.spendMin),
        spendPeriod: rule.spendPeriod === 'MONTH' ? 'LAST_30_DAYS' : rule.spendPeriod,
      };
    });
  }

  async saveRules(actor: any, input: unknown) {
    const shop = await this.shopFor(actor);
    const rules = validateRules(input);
    await this.storedRules.manager.transaction(async (manager) => {
      for (const rule of rules) {
        await manager.createQueryBuilder()
          .insert()
          .into(CustomerSegmentRule)
          .values({ shopId: shop.id, ...rule })
          .orUpdate(['frequencyMin', 'frequencyMax', 'frequencyPeriod', 'spendMin', 'spendPeriod'], ['shopId', 'segment'])
          .updateEntity(false)
          .execute();
      }
    });
    return this.overview(actor, {});
  }

  private async rowsFor(shop: Shop, rules: SegmentRule[]): Promise<CustomerRow[]> {
    const now = new Date();
    const last30Start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    const rows = await this.shops.manager.query(`
      SELECT u.id, u.name, u.email, u.phone, u.user_type,
        COALESCE(m.last30Count, 0) AS last30Count,
        COALESCE(m.last30Spend, 0) AS last30Spend,
        COALESCE(m.monthCount, 0) AS monthCount,
        COALESCE(m.allCount, 0) AS allCount,
        COALESCE(m.monthSpend, 0) AS monthSpend,
        COALESCE(m.allSpend, 0) AS allSpend,
        m.lastActive AS lastActive
      FROM users u
      LEFT JOIN (
        SELECT o.userId AS userId,
          SUM(CASE WHEN o.status IN ('DELIVERED','HAND_OVER','COMPLETED')
            AND o.created_datetime >= ? AND o.created_datetime <= ? THEN 1 ELSE 0 END) AS last30Count,
          SUM(CASE WHEN o.status IN ('DELIVERED','HAND_OVER','COMPLETED')
            AND o.created_datetime >= ? AND o.created_datetime <= ? THEN o.total ELSE 0 END) AS last30Spend,
          SUM(CASE WHEN o.status IN ('DELIVERED','HAND_OVER','COMPLETED')
            AND o.created_datetime >= ? AND o.created_datetime < ? THEN 1 ELSE 0 END) AS monthCount,
          SUM(CASE WHEN o.status IN ('DELIVERED','HAND_OVER','COMPLETED') THEN 1 ELSE 0 END) AS allCount,
          SUM(CASE WHEN o.status IN ('DELIVERED','HAND_OVER','COMPLETED')
            AND o.created_datetime >= ? AND o.created_datetime < ? THEN o.total ELSE 0 END) AS monthSpend,
          SUM(CASE WHEN o.status IN ('DELIVERED','HAND_OVER','COMPLETED') THEN o.total ELSE 0 END) AS allSpend,
          MAX(o.created_datetime) AS lastActive
        FROM orders o WHERE o.shopId = ? AND o.userId IS NOT NULL GROUP BY o.userId
      ) m ON m.userId = u.id
      WHERE u.is_deleted = 0 AND (u.vendorId = ? OR (u.vendorId IS NULL AND m.userId IS NOT NULL))
      ORDER BY u.id DESC
    `, [last30Start, now, last30Start, now, monthStart, nextMonth, monthStart, nextMonth, shop.id, shop.vendor.id]);
    return rows.map((row) => {
      const metrics = {
        last30Count: Number(row.last30Count), last30Spend: Number(row.last30Spend),
        monthCount: Number(row.monthCount), allCount: Number(row.allCount),
        monthSpend: Number(row.monthSpend), allSpend: Number(row.allSpend),
      };
      return { ...row, ...metrics, segment: matchingSegment(metrics, rules) };
    });
  }

  private selectRows(rows: CustomerRow[], search: string, segment: string) {
    const needle = search.trim().toLowerCase();
    return rows.filter((row) =>
      (segment === 'ALL' || row.segment === segment) &&
      (!needle || [row.name, row.email, row.phone, String(row.id)]
        .some((value) => String(value ?? '').toLowerCase().includes(needle))));
  }

  async overview(actor: any, query: { search?: string; segment?: string; page?: string; limit?: string }) {
    const shop = await this.shopFor(actor);
    const rules = await this.rulesFor(shop.id);
    const all = await this.rowsFor(shop, rules);
    const segment = [...SEGMENTS, 'UNSEGMENTED'].includes(query.segment as any) ? query.segment : 'ALL';
    const filtered = this.selectRows(all, query.search ?? '', segment);
    const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit ?? '10', 10) || 10));
    const counts = Object.fromEntries([...SEGMENTS, 'UNSEGMENTED'].map((name) => [name, all.filter((row) => row.segment === name).length]));
    return {
      shopId: shop.id, currency: shop.display_currency,
      rules, counts, totalCustomers: all.length,
      customers: filtered.slice((page - 1) * limit, page * limit),
      total: filtered.length, page, limit, totalPages: Math.ceil(filtered.length / limit),
    };
  }

  async customer(actor: any, customerId: number) {
    const shop = await this.shopFor(actor);
    const rules = await this.rulesFor(shop.id);
    const customer = (await this.rowsFor(shop, rules)).find((row) => row.id === customerId);
    if (!customer) throw new NotFoundException('Customer not found in this shop');
    const orders = await this.shops.manager.query(`
      SELECT id, order_id, status, currency, total, created_datetime
      FROM orders WHERE shopId = ? AND userId = ? ORDER BY created_datetime DESC LIMIT 50
    `, [shop.id, customerId]);
    return { customer, orders };
  }

  async exportCsv(actor: any, query: { search?: string; segment?: string }) {
    const shop = await this.shopFor(actor);
    const rules = await this.rulesFor(shop.id);
    const segment = [...SEGMENTS, 'UNSEGMENTED'].includes(query.segment as any) ? query.segment : 'ALL';
    const rows = this.selectRows(await this.rowsFor(shop, rules), query.search ?? '', segment);
    const escape = (value: unknown) => {
      let text = String(value ?? '');
      if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    return [
      ['Customer ID', 'Name', 'Email', 'Phone', 'Type', 'Segment', 'Orders last 30 days', 'Spend last 30 days', 'All orders', 'All spend', 'Last active'].join(','),
      ...rows.map((row) => [row.id, row.name, row.email, row.phone, row.user_type, row.segment,
        row.last30Count, row.last30Spend, row.allCount, row.allSpend, row.lastActive?.toISOString?.() ?? row.lastActive]
        .map(escape).join(',')),
    ].join('\r\n');
  }
}
