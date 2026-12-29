import { buildRows, project } from './rows';

const order = (id: number, status: string, productId = 'product-a') => ({
  id,
  order_id: `ORDER-${id}`,
  total: 200,
  status,
  status_history: [{ status, at: '2026-12-10T10:00:00Z' }],
  created_datetime: '2026-12-10T09:00:00Z',
  shop: { id: 1, name: 'Shop' },
  orderProducts: [{
    id,
    product: { original_product_id: productId, name: productId, sku: productId },
    qty: 2,
    purchase_price: 100,
    discount_amount: 0,
    order_discount_amount: 0,
    wholesale_unit_charge: 70,
  }],
});

describe('product sales rows', () => {
  it('includes pending-only products while keeping sales amounts limited to fulfilled orders', () => {
    const rows = project('sales', buildRows('sales', {
      orders: [
        order(1, 'DELIVERED'),
        order(2, 'PENDING'),
        order(3, 'CANCELED'),
        order(4, 'PENDING', 'product-b'),
      ],
      events: [], products: [], shops: [],
    }, {}));
    const productA = rows.find((row) => row.product_key === 'product-a/');
    const productB = rows.find((row) => row.product_key === 'product-b/');
    expect(productA).toMatchObject({
      orders: 1,
      gross: 200,
      net: 200,
      pending_orders: 1,
      rejected_orders: 1,
    });
    expect(productB).toMatchObject({
      orders: 0,
      gross: 0,
      net: 0,
      pending_orders: 1,
      rejected_orders: 0,
    });
  });
});
