import { OrdersService } from './orders.service';
import { OrderDelivery } from './entities/order-delivery.entity';
import { Orders } from './entities/order.entity';
import { recordPosition } from '../catalogue-reports/ledger';

jest.mock('../catalogue-reports/ledger', () => ({
  event: jest.fn(),
  recordPosition: jest.fn(),
}));

describe('OrdersService.statusUpdate', () => {
  it('preserves an existing delivery record when moving an order to processing', async () => {
    const order = {
      id: 48,
      status: 'CONFIRMED',
      total: 125,
      status_history: [],
    } as Orders;
    const line = { hold_stock: 0, status: 'CONFIRMED' };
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
    const service = new OrdersService(
      { manager: { transaction: (work) => work(manager) } } as any,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    );

    await service.statusUpdate(48, 'PROCESSING', {
      id: 1,
      role: 'admin',
      roleType: 'admin',
    });

    expect(manager.findOneBy).toHaveBeenCalledWith(OrderDelivery, {
      order_id: 48,
    });
    expect(manager.insert).not.toHaveBeenCalled();
    expect(manager.save).toHaveBeenCalledWith(order);
    expect(recordPosition).toHaveBeenCalled();
  });
});
