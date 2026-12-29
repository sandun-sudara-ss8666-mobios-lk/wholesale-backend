import * as bcrypt from 'bcrypt';
import { OrdersService } from './orders.service';
import { User } from '../user/entities/user.entity';
import { USER_TYPE } from '../utils/types';

jest.mock('../catalogue-reports/ledger', () => ({ recordPosition: jest.fn() }));

describe('guest order placement', () => {
  const email = 'buyer@example.test';
  const contact = { email, contact_name: 'Recipient', contact_phone: '123', address: 'Store Pick Up' };

  function checkout(existing: Partial<User>[], createAccount = false, validQuote = true, vendorId = 2) {
    const manager = {
      find: jest.fn().mockResolvedValue(existing),
      query: jest.fn().mockResolvedValue([]),
      findOneOrFail: jest.fn().mockResolvedValue({ vendor: { id: 2 } }),
      save: jest.fn(async (target, record = target) => Object.assign(record, { id: record.id || 12 })),
      create: jest.fn((_entity, record) => ({ ...record })),
      update: jest.fn(),
    };
    const mail = { sendAccountCredentialsEmail: jest.fn() };
    const service = Object.assign(Object.create(OrdersService.prototype), {
      ordersRepository: { manager: { transaction: (work) => work(manager) } },
      mailService: mail,
      processOrderItems: jest.fn(),
      notifyOrderPlaced: jest.fn(),
      quote: jest.fn().mockResolvedValue({ shop_id: 1, quote_token: 'current', total: 100, currency: 'LKR' }),
    });
    const result = service.create({
      shipping: contact, billing: contact, payment_method: 'CASH', shipping_method: 'PICK_UP',
      product: [{ product_id: '1', qty: 1 }], checkout_source: 'CART', create_account: createAccount,
      quote_token: validQuote ? 'current' : 'old',
    }, { role: 'order_guest', email, vendorId });
    return { result, service, mail, manager };
  }

  it('keeps a registered-email guest order out of account history and skips credentials', async () => {
    const { result, service, mail } = checkout([{ id: 4, user_type: USER_TYPE.NON_CORPORATE }], true);
    expect((await result).account.status).toBe('NONE');
    const [order] = service.notifyOrderPlaced.mock.calls[0];
    expect(order.user).toBeNull();
    expect(order.billingAddress.contact_name).toBe('Recipient');
    expect(mail.sendAccountCredentialsEmail).not.toHaveBeenCalled();
  });

  it('reuses the guest while keeping order recipient edits separate', async () => {
    const guest = { id: 7, email, name: 'Original', phone: '456', user_type: USER_TYPE.GUEST };
    const { result, service } = checkout([guest]);
    await result;
    const [order] = service.notifyOrderPlaced.mock.calls[0];
    expect(order.user).toEqual(guest);
    expect(order.user.name).toBe('Original');
    expect(order.billingAddress.contact_phone).toBe('123');
    expect(service.processOrderItems.mock.calls[0][2]).toBeNull();
  });

  it('limits guest email lookup to the quoted shop vendor', async () => {
    const { result, manager } = checkout([]);
    await result;
    expect(manager.find).toHaveBeenCalledWith(User, expect.objectContaining({
      where: { email, vendor: { id: 2 }, is_deleted: false },
    }));
  });

  it('rejects a checkout token issued for another shop', async () => {
    const { result, manager } = checkout([], false, true, 99);
    await expect(result).rejects.toThrow('different shop');
    expect(manager.find).not.toHaveBeenCalled();
  });

  it('adopts a legacy guest only when their orders belong to one shop', async () => {
    const guest = { id: 7, email, user_type: USER_TYPE.GUEST, vendor: null };
    const manager = {
      query: jest.fn().mockResolvedValue([{ id: 7 }]),
      findOne: jest.fn().mockResolvedValue(guest),
      save: jest.fn(async (_entity, row) => row),
    };
    const service = Object.create(OrdersService.prototype) as OrdersService;
    const result = await (service as any).adoptLegacyGuest(email, { id: 1, vendor: { id: 2 } }, manager);
    expect(result.vendor.id).toBe(2);
    expect(manager.query.mock.calls[0][0]).toContain('COUNT(DISTINCT o.shopId) = 1');
    expect(manager.save).toHaveBeenCalledWith(User, guest);
  });

  it('provisions login for the shop vendor and emails the password matching the stored hash', async () => {
    const { result, mail } = checkout([], true);
    expect((await result).account.credentials_sent).toBe(true);
    const [user, password] = mail.sendAccountCredentialsEmail.mock.calls[0];
    expect(user.email).toBe(email);
    expect(user.vendor.id).toBe(2);
    expect(await bcrypt.compare(password, user.password)).toBe(true);
  });

  it('sends the initial order status once to the checkout recipient', async () => {
    const sendOrderStatusEmail = jest.fn();
    const order = {
      id: 12, order_id: 'ORD-12', status: 'PENDING', currency: 'LKR', total: 100, created_datetime: new Date(),
      orderProducts: [], billingAddress: contact, shippingAddress: contact,
    };
    const service = Object.assign(Object.create(OrdersService.prototype), {
      ordersRepository: { findOne: jest.fn().mockResolvedValue(order) },
      mailService: { sendOrderStatusEmail },
    });
    await service.notifyOrderPlaced(order, {
      payment_method: 'CASH', shipping: contact, billing: { ...contact, email: 'billing@example.test' },
    });
    expect(sendOrderStatusEmail).toHaveBeenCalledTimes(1);
    expect(sendOrderStatusEmail).toHaveBeenCalledWith(
      { email, name: 'Recipient' },
      expect.objectContaining({ id: 12, number: 'ORD-12', status: 'PENDING', total: 100 }),
    );
  });

  it('skips account creation and notification on a stale quote', async () => {
    const { result, mail, manager, service } = checkout([], true, false);
    await expect(result).rejects.toThrow('Prices or exchange rates changed');
    expect(manager.save).not.toHaveBeenCalled();
    expect(mail.sendAccountCredentialsEmail).not.toHaveBeenCalled();
    expect(service.notifyOrderPlaced).not.toHaveBeenCalled();
  });
});
