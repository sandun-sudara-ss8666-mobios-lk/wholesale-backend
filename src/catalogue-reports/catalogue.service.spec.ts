import { ForbiddenException } from '@nestjs/common';
import { CatalogueService, authorize } from './catalogue.service';
import { ReportId } from './definitions';
import { Shop } from '../shop/entities/shop.entity';
import { Orders } from '../orders/entities/order.entity';
import { ReportEvent } from './report.entity';

const vendor = { id: 7, role: 'vendor', roleType: 'vendor' };
const makeOrder = (id: number, status: string) => ({
  id,
  order_id: `ORDER-${id}`,
  created_datetime: new Date('2026-12-10T09:00:00Z'),
  status_history: [{ status, at: '2026-12-10T10:00:00Z' }],
  shop: { id: 4, name: 'Own shop' },
  shippingAddress: {
    contact_name: 'Customer', contact_phone: '0771234567', email: 'customer@example.test',
    address: 'Main Street', city: 'Galle', zip_code: '80000',
  },
  orderProducts: [{
    id,
    product: { original_product_id: 'historical-product-a' },
    productAttributeCombination: null,
    qty: 1, purchase_price: 100, discount_amount: 0, order_discount_amount: 0,
  }],
});

describe('product report access and detail', () => {
  it('limits the new report to vendors', () => {
    expect(() => authorize(ReportId.DROPSHIPPER_PRODUCT_REPORT, vendor)).not.toThrow();
    expect(() => authorize(ReportId.DROPSHIPPER_PRODUCT_REPORT, {
      role: 'admin', roleType: 'admin',
    })).toThrow(ForbiddenException);
  });

  it('returns status counts and customer details from the vendor shop', async () => {
    const shops = { find: jest.fn().mockResolvedValue([{ id: 4 }]) };
    const orders = { find: jest.fn().mockResolvedValue([
      makeOrder(1, 'DELIVERED'), makeOrder(2, 'PENDING'), makeOrder(3, 'CANCELED'),
    ]) };
    const events = { find: jest.fn().mockResolvedValue([1, 2, 3].map((lineId) => ({
      detail: { lineId, catalogId: 'product-a' },
    }))) };
    const db = { getRepository: jest.fn((entity) =>
      entity === Shop ? shops : entity === ReportEvent ? events : orders,
    ) };
    const service = new CatalogueService(db as any);
    jest.spyOn(service, 'run').mockResolvedValue({
      currency: 'LKR',
      rows: [{ product_key: 'product-a/', product: 'Product A', sku: 'A',
        orders: 1, units: 1, gross: 100, net: 100, returns: 0 }],
    } as any);

    const detail = await service.productDetail({
      report_id: ReportId.DROPSHIPPER_PRODUCT_REPORT,
      product_key: 'product-a/',
      date_from: '2026-12-01', date_to: '2026-12-31',
    }, vendor);

    expect(shops.find).toHaveBeenCalledWith(expect.objectContaining({
      where: { vendor: { id: 7 } },
    }));
    expect(orders.find).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ shop: { id: expect.anything() }, currency: 'LKR' }),
    }));
    expect(detail).toMatchObject({ pending_orders: 1, rejected_orders: 1, total: 3 });
    expect(detail.orders[0].customer).toMatchObject({
      name: 'Customer', phone: '0771234567', email: 'customer@example.test',
    });
  });
});
