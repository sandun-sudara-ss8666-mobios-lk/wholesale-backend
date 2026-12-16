import { EntityManager } from 'typeorm';
import { ReportEvent } from './report.entity';
import { Orders } from '../orders/entities/order.entity';
import { OrderDelivery } from '../orders/entities/order-delivery.entity';
import { position, money } from './finance';

export async function event(
  m: EntityManager,
  kind: string,
  detail: Record<string, any>,
  order?: Orders,
  actor?: number,
  reference?: string,
) {
  return m.save(
    ReportEvent,
    m.create(ReportEvent, {
      kind,
      detail,
      actor,
      reference,
      orderId: order?.id,
      shopId: order?.shop?.id,
      currency: order?.currency,
    }),
  );
}
// The calling transaction owns the order row lock. Each entry preserves the previous balance.
export async function recordPosition(
  m: EntityManager,
  id: number,
  kind: string,
  actor?: number,
  hold?: boolean,
  note?: string,
) {
  const order = await m.findOneOrFail(Orders, {
    where: { id },
    relations: ['shop', 'orderProducts'],
  });
  const previous = await m.findOne(ReportEvent, {
    where: { orderId: id, kind: 'POSITION' },
    order: { id: 'DESC' },
  });
  const held = hold ?? previous?.detail.hold ?? false;
  const amounts = await m.findOneBy(OrderDelivery, { order_id: id });
  const charge = money(
    order.orderProducts.reduce(
      (s, l) => s + Number(l.wholesale_unit_charge) * l.qty,
      0,
    ),
  );
  const pos = position(order.status, order.total, charge, amounts || {}, held);
  return event(
    m,
    'POSITION',
    {
      reason: kind,
      note,
      hold: held,
      status: order.status,
      amounts,
      position: pos,
      previous: previous?.detail.position ?? null,
    },
    order,
    actor,
  );
}
