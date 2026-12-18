import { OrdersService } from './orders.service';
import { OrderDelivery } from './entities/order-delivery.entity';
import { Orders } from './entities/order.entity';
import { recordPosition } from '../catalogue-reports/ledger';

jest.mock('../catalogue-reports/ledger', () => ({
  event: jest.fn(),
  recordPosition: jest.fn(),
}));

describe('OrdersService.statusUpdate customer email', () => {
  it('emails the customer after a status change commits', async () => {
    const order = {
      id: 48,
      status: 'CONFIRMED',
      payment_status: 'PAID',
      currency: 'LKR',
      total: 125,
      status_history: [],
    } as Orders;
    const line = { hold_stock: 0, status: 'CONFIRMED', qty: 2 };
    const manager = {
      findOne: jest.fn().mockResolvedValueOnce(order).mockResolvedValueOnce({
        ...order,
        shop: { vendor: { id: 3 } },
        orderProducts: [line],
      }),
      findOneOrFail: jest.fn().mockResolvedValue({
        ...order,
        shop: { vendor: { id: 3 } },
        orderProducts: [line],
      }),
      findOneBy: jest.fn().mockResolvedValue({ order_id: 48, cod_due: 125 }),
      save: jest.fn().mockImplementation(async (entity) => entity),
      getRepository: jest.fn(),
      insert: jest.fn(),
    };
    const customerOrder = {
      ...order,
      status: 'PROCESSING',
      user: { email: 'customer@example.com', name: 'Customer' },
      orderProducts: [{ product: { name: 'Tea' }, qty: 2 }],
    };
    const mail = { sendOrderStatusEmail: jest.fn().mockResolvedValue(undefined) };
    const ordersRepository = {
      manager: { transaction: (work) => work(manager) },
      findOne: jest.fn().mockResolvedValue(customerOrder),
    };
    const service = new OrdersService(
      ordersRepository as any,
      null,
      null,
      null,
      null,
      null,
      null,
      mail as any,
      null,
      null,
    );

    await service.statusUpdate(48, 'PROCESSING', {
      id: 1,
      role: 'admin',
      roleType: 'admin',
    });

    expect(ordersRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 48 } }),
    );
    expect(mail.sendOrderStatusEmail).toHaveBeenCalledWith(
      { email: 'customer@example.com', name: 'Customer' },
      expect.objectContaining({
        id: 48,
        status: 'PROCESSING',
        items: [{ name: 'Tea', quantity: 2 }],
      }),
    );
    expect(recordPosition).toHaveBeenCalled();
    expect(manager.findOneBy).toHaveBeenCalledWith(OrderDelivery, {
      order_id: 48,
    });
  });
});
