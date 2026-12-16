import { EntityManager } from 'typeorm';
import { checkStoreCapacity } from './subscription-access';

describe('store subscription capacity', () => {
  function fixture() {
    const vendor = {
      status: 'ACTIVE', is_deleted: false, is_subscription_expired: 'N',
      subscription_status: 'ACTIVE', billing_date: new Date('2026-01-01T00:00:00Z'),
      subscriptionPlan: { id: 1, is_default: 'N', is_active: true, subscription_days: 30, grace_period_days: 5 },
    };
    const db = {
      findOne: jest.fn().mockResolvedValue({ vendor }),
      findOneBy: jest.fn().mockResolvedValue({ value_integer: 10 }),
      find: jest.fn().mockResolvedValue([]),
      countBy: jest.fn().mockResolvedValue(0),
    };
    return { vendor, db, tx: db as unknown as EntityManager };
  }

  beforeEach(() => jest.useFakeTimers().setSystemTime(new Date('2026-02-03T00:00:00Z')));
  afterEach(() => { jest.useRealTimers(); });

  it('allows additions during grace and blocks them after grace', async () => {
    const { tx } = fixture();
    await expect(checkStoreCapacity(tx, 1, 'product_limit', 1)).resolves.toBeUndefined();
    jest.setSystemTime(new Date('2026-02-06T00:00:00Z'));
    await expect(checkStoreCapacity(tx, 1, 'product_limit', 1)).rejects.toThrow('expired');
  });

  it('treats an unassigned limit as zero and counts purchased, unexpired bundles', async () => {
    const { db, tx } = fixture();
    db.findOneBy.mockResolvedValue(null);
    const bundlePackage = { product_count: 2, is_hidden: 'N' };
    db.find.mockResolvedValue([{ bundlePackage, isExpired: true }]);
    await expect(checkStoreCapacity(tx, 1, 'product_limit', 1)).rejects.toThrow('allows 0');
    db.find.mockResolvedValue([{ bundlePackage, isExpired: false }]);
    db.countBy.mockResolvedValue(1);
    await expect(checkStoreCapacity(tx, 1, 'product_limit', 1)).resolves.toBeUndefined();
    await expect(checkStoreCapacity(tx, 1, 'product_limit', 2)).rejects.toThrow('allows 2');
  });
});
