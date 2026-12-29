import { money, position } from './finance';
import { metrics, schemas } from './definitions';

export const day = (t: any) =>
  new Date(new Date(t).getTime() + 19800000).toISOString().slice(0, 10);
export const productKey = (catalogId: string | undefined, originalId: string | undefined, variation?: string) =>
  [catalogId || originalId, variation || ''].join('/');
type Row = Record<string, any>;
const sum = (a: Row[], k: string) =>
  money(a.reduce((n, r) => n + Number(r[k] ?? 0), 0));
function groups(rows: Row[], key: (r: Row) => string | number) {
  const map = new Map<string | number, Row[]>();
  for (const r of rows) {
    const k = key(r);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  }
  return [...map.values()];
}
const ratio = (n: number, d: number) => (d ? n / d : null);
export interface ReportData {
  orders: Row[];
  events: Row[];
  products: Row[];
  shops: Row[];
}
export function buildRows(type: string, data: ReportData, f: any): Row[] {
  const { events, products, shops } = data;
  const byOrder = new Map(
    groups(events, (e) => e.orderId).map((g) => [g[0].orderId, g]),
  );
  const inPeriod = (t: any) => !f.date_from || day(t) >= f.date_from;
  const orders = data.orders.map((o) => {
    const history = (o.status_history || []).filter(
      (h) => !f.date_to || day(h.at) <= f.date_to,
    );
    const status = history.at(-1)?.status ?? 'PENDING';
    const ev = byOrder.get(o.id) || [],
      latest = ev.filter((e) => e.kind === 'POSITION').at(-1);
    const amounts =
      latest?.detail.amounts ?? (!f.date_to ? o.amounts : null) ?? {};
    const lines = o.orderProducts.map((l) => {
      const meta =
        ev.find((e) => e.kind === 'LINE' && e.detail.lineId === l.id)?.detail ||
        {};
      const gross = money(l.purchase_price * l.qty),
        discount = money(
          l.discount_amount * l.qty + Number(l.order_discount_amount),
        );
      return {
        product: l.product?.name || 'Unknown',
        variant: l.productAttributeCombination?.variation ?? null,
        sku: meta.sku || l.product?.sku || l.product?.original_product_id,
        key: productKey(meta.catalogId, l.product?.original_product_id, l.productAttributeCombination?.variation),
        qty: l.qty,
        gross,
        discount,
        charge: money(l.wholesale_unit_charge * l.qty),
        unitCost: meta.unitCost,
        catalogId: meta.catalogId,
      };
    });
    const charge = sum(lines, 'charge'),
      p = position(status, o.total, charge, amounts, latest?.detail.hold);
    const addr = o.shippingAddress || o.billingAddress || {};
    return {
      ...p,
      amounts,
      ev,
      lines,
      charge,
      history,
      status,
      id: o.order_id,
      pk: o.id,
      shopId: o.shop.id,
      shop: o.shop.name,
      customer: addr.contact_name || 'Unknown',
      customerKey: o.user?.id || addr.contact_phone || o.id,
      phone: addr.contact_phone || '',
      city: addr.city || '',
      date: day(o.created_datetime),
      delivery:
        history.find((h) => h.status === 'DELIVERED')?.at ??
        history.find((h) => h.status === 'HAND_OVER')?.at ??
        null,
      tracking: history.some((h) => h.status === 'PROCESSING')
        ? o.tracking_id
        : null,
      product: lines
        .map((l) => [l.product, l.variant].filter(Boolean).join(' / '))
        .join(', '),
      qty: sum(lines, 'qty'),
      billed: Number(o.total),
    };
  });
  const r = orders.filter(
    (o) =>
      inPeriod(o.date) &&
      (!f.status || o.status === f.status) &&
      (!f.sku || o.lines.some((l) => l.sku === f.sku)),
  );
  const changed = events.filter((e) => inPeriod(e.at));
  const isFinal = (s: string) =>
    [
      'DELIVERED',
      'HAND_OVER',
      'RETURNED',
      'FAILED_TO_DELIVER',
    ].includes(s);
  const orderMap = new Map(orders.map((o) => [o.pk, o]));
  switch (type) {
    case 'orders':
      return r;
    case 'overview':
      return groups(r, (o) => o.status).map((g) => ({
        status: g[0].status,
        orders: g.length,
        units: sum(g, 'qty'),
        collected: sum(g, 'collected'),
        refund: sum(g, 'refund'),
        netcash: money(sum(g, 'collected') - sum(g, 'refund')),
        store: sum(g, 'store'),
        logistics: sum(g, 'logistics'),
        earning: sum(g, 'earning'),
      }));
    case 'performance':
      return groups(r, (o) => o.shopId).map((g) => {
        const confirmed = g.filter((o) =>
            o.history.some((h) => h.status === 'CONFIRMED'),
          ).length,
          delivered = g.filter((o) =>
            ['DELIVERED', 'HAND_OVER'].includes(o.status),
          ).length,
          attempted = g.filter((o) => isFinal(o.status)).length;
        return {
          shop: g[0].shop,
          orders: g.length,
          confirmed,
          confirmrate: ratio(confirmed, g.length),
          delivered,
          attempted,
          success: ratio(delivered, attempted),
          returns: g.filter((o) => o.status === 'RETURNED').length,
          cancelled: g.filter((o) => o.status === 'CANCELED').length,
          earning: sum(g, 'earning'),
        };
      });
    case 'dispatch':
      return r
        .filter((o) =>
          [
            'CONFIRMED',
            'PROCESSING',
            'DISPATCHED',
            'FAILED_TO_DELIVER',
            'DELIVERY_NOT_COMPLETE',
          ].includes(o.status),
        )
        .map((o) => ({
          ...o,
          date: o.history.filter((h) => h.status === 'DISPATCHED').at(-1)?.at ?? null,
          courier: 'Internal delivery',
          action: {
            CONFIRMED: 'Accept for processing',
            PROCESSING: 'Dispatch',
            DISPATCHED: 'Record outcome',
            FAILED_TO_DELIVER: 'Arrange return',
            DELIVERY_NOT_COMPLETE: 'Retry dispatch or mark failed',
          }[o.status],
        }));
    case 'courier': {
      if (!r.length) return [];
      const deposit = money(
          r.reduce((n, o) => n + Number(o.amounts.remitted || 0), 0),
        ),
        fees = money(
          r.reduce((n, o) => n + Number(o.amounts.fee_offset || 0), 0),
        ),
        remitted = money(deposit + fees),
        collected = sum(r, 'collected');
      return [
        {
          courier: 'Internal delivery',
          collected,
          remitted,
          fees,
          deposit,
          outstanding: money(collected - remitted),
          expected: sum(
            r.filter((o) => o.status === 'DISPATCHED'),
            'billed',
          ),
        },
      ];
    }
    case 'sales':
    case 'profit': {
      const lines = r
        .filter((o) =>
          type === 'sales' || o.history.some((h) =>
            ['DELIVERED', 'HAND_OVER'].includes(h.status),
          ),
        )
        .flatMap((o) =>
          o.lines
            .filter((l) => !f.sku || l.sku === f.sku)
            .map((l) => ({
              ...l,
              id: o.id,
              status: o.status,
              saleEligible: o.history.some((h) =>
                ['DELIVERED', 'HAND_OVER'].includes(h.status),
              ),
            })),
        );
      return groups(lines, (l) => l.key).map((g) => {
        const sold = g.filter((l) => l.saleEligible),
          kept = sold.filter((l) =>
            ['DELIVERED', 'HAND_OVER'].includes(l.status),
          ),
          ret = sold.filter((l) => l.status === 'RETURNED'),
          gross = sum(sold, 'gross'),
          discount = sum(sold, 'discount'),
          refund = money(sum(ret, 'gross') - sum(ret, 'discount')),
          net = money(gross - discount - refund),
          store = sum(kept, 'charge'),
          acquisition = kept.some((l) => l.unitCost == null)
            ? null
            : money(kept.reduce((n, l) => n + l.qty * l.unitCost, 0)),
          contribution =
            acquisition == null ? null : money(store - acquisition);
        return {
          product_key: g[0].key,
          sku: g[0].sku,
          product: [g[0].product, g[0].variant].filter(Boolean).join(' / '),
          units: sum(kept, 'qty'),
          store,
          ...(type === 'profit'
            ? {
                acquisition,
                contribution,
                margin:
                  contribution == null ? null : ratio(contribution, store),
              }
            : {
                orders: new Set(sold.map((l) => l.id)).size,
                pending_orders: new Set(g.filter((l) => l.status === 'PENDING').map((l) => l.id)).size,
                rejected_orders: new Set(g.filter((l) => l.status === 'CANCELED').map((l) => l.id)).size,
                returns: sum(ret, 'qty'),
                gross,
                discount,
                refund,
                net,
                margin: money(net - store),
              }),
        };
      });
    }
    case 'confirmation':
      return r
        .filter((o) => ['PENDING', 'CONFIRMED', 'CANCELED'].includes(o.status))
        .map((o) => {
          const calls = o.ev.filter((e) => e.kind === 'CALL'),
            last = calls.at(-1);
          return {
            ...o,
            phone: o.phone ? '***' + o.phone.slice(-4) : null,
            calls: calls.length,
            lastcall: last?.at ?? null,
            followup:
              o.status === 'PENDING' ? (last?.detail.followup ?? null) : null,
            note: last?.detail.note ?? o.history.at(-1)?.note ?? null,
          };
        });
    case 'customers':
      return groups(r, (o) => o.customerKey).map((g) => ({
        customer: g[0].customer,
        city: g[0].city,
        orders: g.length,
        delivered: g.filter((o) =>
          ['DELIVERED', 'HAND_OVER'].includes(o.status),
        ).length,
        exceptions: g.filter((o) =>
          [
            'CANCELED',
            'RETURNED',
            'FAILED_TO_DELIVER',
            'DELIVERY_NOT_COMPLETE',
          ].includes(o.status),
        ).length,
        spend: money(
          g
            .filter((o) => ['DELIVERED', 'HAND_OVER'].includes(o.status))
            .reduce(
              (n, o) => n + sum(o.lines, 'gross') - sum(o.lines, 'discount'),
              0,
            ),
        ),
        date: g
          .map((o) => o.date)
          .sort()
          .at(-1),
      }));
    case 'financial': {
      const paid = new Map<number, number>();
      for (const e of events.filter((e) => e.kind === 'PAYOUT'))
        for (const c of e.detail.credits)
          paid.set(c.order_id, money((paid.get(c.order_id) || 0) + c.amount));
      return r
        .filter((o) => isFinal(o.status))
        .map((o) => ({
          ...o,
          bucket:
            o.bucket === 'Available' && paid.has(o.pk)
              ? (paid.get(o.pk) || 0) >= o.earning
                ? 'Paid'
                : 'Partially paid'
              : o.bucket,
        }));
    }
    case 'returns':
      return r
        .filter((o) =>
          [
            'CANCELED',
            'FAILED_TO_DELIVER',
            'RETURNED',
          ].includes(o.status),
        )
        .map((o) => ({
          ...o,
          reason: o.history.at(-1)?.note ?? null,
          reversed:
            o.history.some((h) =>
              ['DELIVERED', 'HAND_OVER'].includes(h.status),
            ) &&
            o.status === 'RETURNED'
              ? o.charge
              : 0,
          stock:
            o.status === 'CANCELED'
              ? 'Hold released'
              : o.ev.some((e) => e.kind === 'RESTOCK')
                ? 'Restock recorded'
                : 'No restock recorded',
        }));
    case 'settlement':
      return shops.map((shop) => {
        let opening = 0,
          released = 0,
          loss = 0,
          paid = 0;
        const state = new Map<number, any>();
        for (const e of events.filter((e) => e.shopId === shop.id)) {
          if (e.kind === 'PAYOUT') {
            if (inPeriod(e.at)) paid += e.detail.amount;
            else opening -= e.detail.amount;
          }
          if (e.kind !== 'POSITION') continue;
          const next = e.detail.position,
            delta = money(
              next.available - (state.get(e.orderId)?.available ?? 0),
            );
          state.set(e.orderId, next);
          if (!inPeriod(e.at)) opening += delta;
          else if (delta < 0) loss += delta;
          else released += delta;
        }
        const last = [...state.values()];
        return {
          shop: shop.name,
          opening: money(opening),
          released: money(released),
          loss: money(loss),
          paid: money(paid),
          available: money(opening + released + loss - paid),
          held: sum(last, 'held'),
          awaiting: sum(last, 'awaiting'),
          estimated: sum(last, 'estimated'),
        };
      });
    case 'payout':
      return changed
        .filter((e) => e.kind === 'PAYOUT')
        .map((e) => ({
          batch: e.id,
          credits: e.detail.credits,
          debits: e.detail.debits ?? [],
          shop: shops.find((s) => s.id === e.shopId)?.name,
          date: day(e.at),
          id: e.detail.credits
            .map((c) => orderMap.get(c.order_id)?.id ?? c.order_id)
            .join(', '),
          released: e.detail.released ?? e.detail.amount,
          deductions: e.detail.deductions ?? 0,
          paid: e.detail.amount,
          reference: e.detail.bank_reference,
          status: 'Paid',
        }));
    case 'audit':
      return changed
        .filter((e) => !['LINE'].includes(e.kind))
        .map((e) => ({
          date: day(e.at),
          time: new Date(e.at).toLocaleTimeString('en-GB', {
            timeZone: 'Asia/Colombo',
          }),
          actor: e.actor ?? 'System',
          entity:
            orderMap.get(e.orderId)?.id ?? e.detail.catalogId ?? e.reference,
          action: e.kind === 'POSITION' ? e.detail.reason : e.kind,
          before:
            e.kind === 'POSITION'
              ? (e.detail.previous?.available ?? null)
              : (e.detail.before ?? null),
          after:
            e.kind === 'POSITION'
              ? e.detail.position.available
              : (e.detail.after ?? e.detail.amount ?? null),
          reason: e.detail.note ?? e.detail.reason ?? e.reference,
        }));
    case 'inventory':
      return products
        .map((p) => {
          const lines = orders.flatMap((o) =>
            o.lines
              .filter((l) => l.catalogId === p.id)
              .map((l) => ({ ...l, o })),
          );
          const processed = lines.flatMap((l) =>
            l.o.history
              .filter((h) => h.status === 'PROCESSING')
              .map((h) => ({ at: h.at, qty: l.qty })),
          );
          const moves = events.filter(
            (e) =>
              e.detail.catalogId === p.id &&
              ['RECEIPT', 'ADJUSTMENT', 'RESTOCK'].includes(e.kind),
          );
          const movement = (a: Row[]) =>
            a.reduce((n, e) => n + e.detail.qty, 0);
          const before = moves.filter((e) => !inPeriod(e.at)),
            period = moves.filter((e) => inPeriod(e.at));
          const opening =
              movement(before) -
              sum(
                processed.filter((e) => !inPeriod(e.at)),
                'qty',
              ),
            sent = sum(
              processed.filter((e) => inPeriod(e.at)),
              'qty',
            );
          const receipts = movement(period.filter((e) => e.kind !== 'RESTOCK')),
            restocked = movement(period.filter((e) => e.kind === 'RESTOCK'));
          const reserved = sum(
              lines.filter((l) =>
                ['PENDING', 'CONFIRMED'].includes(l.o.status),
              ),
              'qty',
            ),
            onhand = opening + receipts + restocked - sent,
            available = onhand - reserved;
          const reorder =
            events
              .filter((e) => e.kind === 'COST' && e.detail.catalogId === p.id)
              .at(-1)?.detail.reorderLevel ?? 0;
          return {
            sku: lines[0]?.sku || p.id,
            product: p.title,
            opening,
            receipts,
            sent,
            restocked,
            onhand,
            reserved,
            available,
            reorder,
            flag: available < reorder ? 'LOW' : 'OK',
          };
        })
        .filter((p) => !f.sku || p.sku === f.sku);
    default:
      throw new Error('Unknown report');
  }
}
export function project(type: string, rows: Row[]) {
  return rows.map((r) => ({
    ...Object.fromEntries(schemas[type].map((c) => [c.key, r[c.key] ?? null])),
    ...(type === 'sales' ? {
      product_key: r.product_key,
      pending_orders: r.pending_orders,
      rejected_orders: r.rejected_orders,
    } : {}),
    ...(r.pk != null ? { order_pk: r.pk } : {}),
    ...(type === 'payout' ? { credits: r.credits, debits: r.debits } : {}),
  }));
}
export function kpis(type: string, rows: Row[]) {
  const matches = {
    low: 'LOW',
    dispatched: 'DISPATCHED',
    failed: 'FAILED_TO_DELIVER',
    returnevents: 'RETURNED',
    holds: 'Hold applied',
    payevents: 'PAYOUT',
    pending: 'PENDING',
    confirmed: 'CONFIRMED',
    delivered: ['DELIVERED', 'HAND_OVER'],
  };
  return metrics[type].map(([label, key, op, format]) => ({
    label,
    format,
    value:
      op === 'count'
        ? rows.length
        : op === 'sum'
          ? rows.some((r) => r[key] == null)
            ? null
            : sum(rows, key)
          : rows.filter((r) => {
              const match = matches[op];
              return Array.isArray(match)
                ? match.includes(r[key])
                : r[key] === match;
            }).length,
  }));
}
