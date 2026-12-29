import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, In, LessThan } from 'typeorm';
import { Workbook } from 'exceljs';
import { Shop } from '../shop/entities/shop.entity';
import { Orders } from '../orders/entities/order.entity';
import { OrderDelivery } from '../orders/entities/order-delivery.entity';
import { CatalogProduct } from '../wholesale/catalog.entity';
import { ReportEvent } from './report.entity';
import { catalogue, ReportId, schemas } from './definitions';
import { buildRows, day, kpis, productKey, project } from './rows';
import { central } from './support.service';

export function authorize(id: string, user: any) {
  if (!Object.prototype.hasOwnProperty.call(catalogue, id))
    throw new NotFoundException('Unknown report ID');
  if (id.startsWith('DROPSHIPPER_')) {
    if (user.role !== 'vendor' || user.roleType !== 'vendor')
      throw new ForbiddenException();
  } else if (!central(user)) throw new ForbiddenException();
}
function validDate(s: any) {
  return (
    typeof s === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}
@Injectable()
export class CatalogueService {
  constructor(private db: DataSource) {}
  list(user: any) {
    return Object.entries(catalogue)
      .filter(([id]) => {
        try {
          authorize(id, user);
          return true;
        } catch {
          return false;
        }
      })
      .map(([id, type]) => ({ id, type }));
  }
  async run(request: unknown, user: any, excel = false) {
    if (!request || typeof request !== 'object' || Array.isArray(request))
      throw new BadRequestException('Expected a JSON object with report_id');
    const {report_id: id, ...f} = request as Record<string, any>;
    if (typeof id !== 'string' || !Object.values(ReportId).includes(id as ReportId))
      throw new BadRequestException('report_id must be a supported uppercase ReportId');
    authorize(id, user);
    const type = catalogue[id as ReportId], inventory = type === 'inventory';
    const keys = [
      'date_from',
      'date_to',
      'currency',
      'page',
      'limit',
      'search',
    ];
    if (central(user) && !inventory) keys.push('shop_id');
    if (!['inventory', 'settlement', 'payout', 'audit'].includes(type))
      keys.push('status', 'sku');
    if (inventory) keys.push('sku');
    const invalid = Object.keys(f).find(k => !keys.includes(k));
    if (invalid) throw new BadRequestException(`${invalid} is not supported for ${id}`);
    if (Object.values(f).some(value => value === null))
      throw new BadRequestException('Omit unused filters instead of sending null');
    const allStatuses = [
      'PENDING',
      'CONFIRMED',
      'PROCESSING',
      'DISPATCHED',
      'DELIVERED',
      'HAND_OVER',
      'FAILED_TO_DELIVER',
      'DELIVERY_NOT_COMPLETE',
      'RETURNED',
      'CANCELED',
    ];
    const statusByType: Record<string,string[]> = {
      dispatch: [
        'CONFIRMED',
        'PROCESSING',
        'DISPATCHED',
        'FAILED_TO_DELIVER',
        'DELIVERY_NOT_COMPLETE',
      ],
      confirmation: ['PENDING','CONFIRMED','CANCELED'],
      returns: [
        'CANCELED',
        'FAILED_TO_DELIVER',
        'RETURNED',
      ],
      financial: [
        'DELIVERED',
        'HAND_OVER',
        'RETURNED',
        'FAILED_TO_DELIVER',
      ],
      sales: ['DELIVERED', 'HAND_OVER', 'RETURNED'],
      profit: ['DELIVERED', 'HAND_OVER', 'RETURNED'],
    };
    const allowedStatuses = id === ReportId.DROPSHIPPER_PRODUCT_REPORT
      ? allStatuses
      : statusByType[type] ?? allStatuses;
    if (f.status !== undefined && !allowedStatuses.includes(f.status))
      throw new BadRequestException(`Invalid status for ${id}`);

    for (const k of ['date_from', 'date_to'])
      if (f[k] != null && !validDate(f[k]))
        throw new BadRequestException('Use YYYY-MM-DD dates');
    if (f.date_from && f.date_to && f.date_from > f.date_to)
      throw new BadRequestException('Invalid date range');
    if (
      f.shop_id != null &&
      (!Number.isSafeInteger(f.shop_id) || f.shop_id < 1)
    )
      throw new BadRequestException('Invalid shop ID');
    if (
      f.currency != null &&
      (typeof f.currency !== 'string' || !/^[A-Z]{3}$/.test(f.currency))
    )
      throw new BadRequestException('Invalid currency');
    for (const k of ['search', 'sku', 'status'])
      if (f[k] != null && (typeof f[k] !== 'string' || f[k].length > 150))
        throw new BadRequestException('Invalid filter');
    const page = f.page ?? 1,
      limit = f.limit ?? 25;
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 200
    )
      throw new BadRequestException('Invalid pagination');
    const end = f.date_to
      ? new Date(Date.parse(f.date_to + 'T00:00:00+05:30') + 86400000)
      : null;
    const result = await this.db.transaction('REPEATABLE READ', async (m) => {
      const shops = await m.find(Shop, {
        select: { id: true, name: true, display_currency: true },
        where: central(user)
          ? f.shop_id
            ? { id: f.shop_id }
            : {}
          : { vendor: { id: Number(user.id) } },
      });
      const currency =
        f.currency ??
        (!central(user) ? shops[0]?.display_currency : null) ??
        'LKR';
      const ids = shops.map((s) => s.id);
      const orders = ids.length
        ? await m.find(Orders, {
            where: {
              shop: { id: In(ids) },
              ...(!inventory ? { currency } : {}),
              ...(end ? { created_datetime: LessThan(end) } : {}),
            },
            relations: [
              'shop',
              'orderProducts',
              'orderProducts.product',
              'orderProducts.productAttributeCombination',
              'shippingAddress',
              'billingAddress',
              'user',
            ],
            order: { id: 'ASC' },
          })
        : [];
      const eventFilter = { ...(end ? { at: LessThan(end) } : {}) };
      const eventsQuery = m
        .createQueryBuilder(ReportEvent, 'e')
        .where(eventFilter);
      if (!inventory) {
        if (ids.length)
          eventsQuery.andWhere(
            '(e.shopId IN (:...ids) AND e.currency=:currency' +
              (central(user) && !f.shop_id && type === 'audit'
                ? ' OR e.shopId IS NULL'
                : '') +
              ')',
            { ids, currency },
          );
        else eventsQuery.andWhere('1=0');
      }
      const events = await eventsQuery.orderBy('e.id', 'ASC').getMany();
      const products = inventory
        ? await m.find(CatalogProduct, {
            where: end ? { createdAt: LessThan(end) } : {},
            order: { id: 'ASC' },
          })
        : [];
      const actual =
        orders.length && !end
          ? await m.findBy(OrderDelivery, {
              order_id: In(orders.map((o) => o.id)),
            })
          : [];
      const byId = new Map(actual.map((a) => [a.order_id, a]));
      let rows = project(
        type,
        buildRows(
          type,
          {
            shops,
            products,
            events,
            orders: orders.map((o) => ({ ...o, amounts: byId.get(o.id) })),
          },
          f,
        ),
      );
      if (f.search) {
        const needle = f.search.trim().toLowerCase();
        rows = rows.filter((r) =>
          Object.values(r).some((v) =>
            String(v ?? '')
              .toLowerCase()
              .includes(needle),
          ),
        );
      }
      return {
        report_id: id,
        currency,
        summary: kpis(type, rows),
        total: rows.length,
        page,
        limit,
        rows: excel ? rows : rows.slice((page - 1) * limit, page * limit),
      };
    });
    return result;
  }
  async productDetail(request: unknown, user: any) {
    if (!request || typeof request !== 'object' || Array.isArray(request))
      throw new BadRequestException('Expected a product detail request');
    const { product_key, report_id, page = 1, limit = 25, ...filters } = request as Record<string, any>;
    if (typeof product_key !== 'string' || !product_key || product_key.length > 300)
      throw new BadRequestException('Invalid product key');
    if (![ReportId.MAIN_STORE_SALES, ReportId.DROPSHIPPER_SALES, ReportId.DROPSHIPPER_PRODUCT_REPORT].includes(report_id))
      throw new BadRequestException('Use a product sales report ID');
    if ('status' in filters || 'search' in filters || 'sku' in filters)
      throw new BadRequestException('Product details use the full status range');
    const report = await this.run({ report_id, page, limit, ...filters }, user, true);
    const row = report.rows.find((item) => item.product_key === product_key) as Record<string, any> | undefined;
    if (!row) throw new NotFoundException('Product not found in this report');
    const shops = await this.db.getRepository(Shop).find({
      select: { id: true },
      where: central(user)
        ? filters.shop_id ? { id: filters.shop_id } : {}
        : { vendor: { id: Number(user.id) } },
    });
    const end = filters.date_to
      ? new Date(Date.parse(filters.date_to + 'T00:00:00+05:30') + 86400000)
      : null;
    const orders = shops.length ? await this.db.getRepository(Orders).find({
      where: {
        shop: { id: In(shops.map((shop) => shop.id)) },
        currency: report.currency,
        ...(end ? { created_datetime: LessThan(end) } : {}),
      },
      relations: ['shop', 'orderProducts', 'orderProducts.product', 'orderProducts.productAttributeCombination', 'shippingAddress', 'billingAddress'],
      order: { created_datetime: 'DESC', id: 'DESC' },
    }) : [];
    const lineEvents = orders.length ? await this.db.getRepository(ReportEvent).find({
      where: {
        kind: 'LINE',
        orderId: In(orders.map((order) => order.id)),
        shopId: In(shops.map((shop) => shop.id)),
        ...(end ? { at: LessThan(end) } : {}),
      },
    }) : [];
    const catalogByLine = new Map(lineEvents.map((event) =>
      [Number(event.detail.lineId), event.detail.catalogId as string | undefined],
    ));
    const matching = orders.flatMap((order) => {
      const date = day(order.created_datetime);
      if (filters.date_from && date < filters.date_from) return [];
      const lines = order.orderProducts.filter((line) =>
        productKey(catalogByLine.get(line.id), line.product?.original_product_id,
          line.productAttributeCombination?.variation) === product_key,
      );
      if (!lines.length) return [];
      const history = (order.status_history || []).filter((entry) =>
        !filters.date_to || day(entry.at) <= filters.date_to,
      );
      const address = order.shippingAddress || order.billingAddress;
      return [{
        order_id: order.order_id,
        status: history.at(-1)?.status ?? 'PENDING',
        date,
        shop: order.shop?.name,
        qty: lines.reduce((total, line) => total + line.qty, 0),
        retained_sales: lines.reduce((total, line) => total +
          (['DELIVERED', 'HAND_OVER'].includes(history.at(-1)?.status)
            ? line.purchase_price * line.qty - line.discount_amount * line.qty - Number(line.order_discount_amount)
            : 0), 0),
        customer: {
          name: address?.contact_name || 'Unknown',
          phone: address?.contact_phone || null,
          email: address?.email || null,
          address: address?.address || null,
          city: address?.city || null,
          zip_code: address?.zip_code || null,
          country: address?.country || null,
        },
      }];
    });
    const status_counts: Record<string, number> = {};
    const daily = new Map<string, number>();
    for (const order of matching) {
      status_counts[order.status] = (status_counts[order.status] || 0) + 1;
      daily.set(order.date, (daily.get(order.date) || 0) + order.retained_sales);
    }
    return {
      report_id,
      currency: report.currency,
      product_key,
      product: row.product,
      sku: row.sku,
      sales: {
        orders: row.orders,
        units: row.units,
        gross: row.gross,
        net: row.net,
        returns: row.returns,
      },
      pending_orders: status_counts.PENDING || 0,
      rejected_orders: status_counts.CANCELED || 0,
      status_counts,
      daily_sales: [...daily].filter(([, amount]) => amount !== 0)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, amount]) => ({ date, amount: Math.round(amount * 100) / 100 })),
      total: matching.length,
      page,
      limit,
      orders: matching.slice((page - 1) * limit, page * limit),
    };
  }

  async orderDetail(id: number, user: any) {
    const isAdmin = central(user);
    if (!isAdmin && (user.role !== 'vendor' || user.roleType !== 'vendor'))
      throw new ForbiddenException();
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const order = await m.findOne(Orders, {
        where: {
          id,
          ...(!isAdmin ? { shop: { vendor: { id: Number(user.id) } } } : {}),
        },
        relations: ['shop', 'orderProducts', 'orderProducts.product'],
      });
      if (!order) throw new NotFoundException();
      const amounts = await m.findOneBy(OrderDelivery, { order_id: id });
      const events = await m.find(ReportEvent, {
        where: { orderId: id, shopId: order.shop.id },
        order: { id: 'ASC' },
      });
      const calls = events
        .filter((e) => e.kind === 'CALL')
        .map((e) => ({ at: e.at, ...e.detail }));
      const ledger = events
        .filter((e) => e.kind === 'POSITION')
        .map((e) => ({
          at: e.at,
          reason: e.detail.reason,
          status: e.detail.status,
          position: e.detail.position,
          amounts: e.detail.amounts,
        }));
      return {
        id,
        order_number: order.order_id,
        status: order.status,
        history: order.status_history,
        currency: order.currency,
        total: order.total,
        tracking: order.tracking_id,
        waybill: order.waybill_number,
        amounts,
        calls,
        ledger,
        items: order.orderProducts.map((l) => ({
          product: l.product?.name,
          qty: l.qty,
          held: l.hold_stock,
          unit_price: l.purchase_price,
          wholesale_unit_charge: l.wholesale_unit_charge,
        })),
      };
    });
  }
  async excel(data: Awaited<ReturnType<CatalogueService['run']>>) {
    const book = new Workbook(),
      sheet = book.addWorksheet('Report');
    const columns = schemas[catalogue[data.report_id]];
    sheet.columns = columns.map((c) => ({
      header: c.label,
      key: c.key,
      width: 24,
    }));
    for (const row of data.rows) sheet.addRow(row);
    columns.forEach((c, i) => {
      if (c.format === 'money') sheet.getColumn(i + 1).numFmt = '#,##0.00';
      if (c.format === 'percent') sheet.getColumn(i + 1).numFmt = '0.00%';
    });
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: columns.length },
    };
    const totals = book.addWorksheet('Summary');
    totals.addRow(['Metric', 'Value', 'Currency']);
    for (const k of data.summary)
      totals.addRow([
        k.label,
        k.value,
        k.format === 'money' ? data.currency : '',
      ]);
    return book.xlsx.writeBuffer();
  }
}
