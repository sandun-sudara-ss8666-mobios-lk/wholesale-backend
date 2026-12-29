import { CustomerSegmentsService } from './customer-segments.service';

describe('CustomerSegmentsService', () => {
  const shop = { id: 9, vendor: { id: 3 }, display_currency: 'LKR' };
  const query = jest.fn();
  const shops = { findOne: jest.fn(), manager: { query } };
  const storedRules = { find: jest.fn().mockResolvedValue([]) };
  const service = new CustomerSegmentsService(shops as any, storedRules as any);

  beforeEach(() => {
    jest.clearAllMocks();
    shops.findOne.mockResolvedValue(shop);
    storedRules.find.mockResolvedValue([]);
    query.mockResolvedValue([
      { id: 1, name: 'One', email: 'one@example.test', phone: null, user_type: 'GUEST', last30Count: '10', last30Spend: '2500', monthCount: '8', allCount: '12', monthSpend: '2000', allSpend: '3000', lastActive: null },
      { id: 2, name: 'Two', email: 'two@example.test', phone: null, user_type: 'NON_CORPORATE', last30Count: '0', last30Spend: '0', monthCount: '0', allCount: '3', monthSpend: '0', allSpend: '100', lastActive: null },
    ]);
  });

  it('uses the authenticated vendor shop and returns disjoint counts', async () => {
    const result = await service.overview({ role: 'vendor', id: 3 }, { segment: 'PLATINUM' });
    expect(shops.findOne).toHaveBeenCalledWith(expect.objectContaining({ where: { vendor: { id: 3 }, is_deleted: false } }));
    expect(query.mock.calls[0][1][8]).toBe(9);
    expect(query.mock.calls[0][1][9]).toBe(3);
    expect(query.mock.calls[0][0]).toContain('o.userId IS NOT NULL');
    const [start, end, spendStart, spendEnd] = query.mock.calls[0][1];
    expect(end.getTime() - start.getTime()).toBe(30 * 24 * 60 * 60 * 1000);
    expect(spendStart).toEqual(start);
    expect(spendEnd).toEqual(end);
    expect(result.counts.PLATINUM).toBe(1);
    expect(result.counts.UNSEGMENTED).toBe(1);
    expect(result.customers.map((item) => item.id)).toEqual([1]);
  });

  it('maps saved monthly frequency and spend rules to the rolling period', async () => {
    storedRules.find.mockResolvedValue([{
      segment: 'BRONZE', frequencyMin: 1, frequencyMax: 2, frequencyPeriod: 'MONTH',
      spendMin: '100', spendPeriod: 'MONTH',
    }]);
    const result = await service.overview({ role: 'vendor', id: 3 }, {});
    expect(result.rules[0]).toEqual(expect.objectContaining({
      frequencyPeriod: 'LAST_30_DAYS', spendPeriod: 'LAST_30_DAYS', spendMin: 100,
    }));
  });

  it('exports the 30-day metrics instead of the retained monthly metrics', async () => {
    const csv = await service.exportCsv({ role: 'vendor', id: 3 }, { segment: 'PLATINUM' });
    expect(csv).toContain('Orders last 30 days,Spend last 30 days');
    expect(csv).toContain('"PLATINUM","10","2500","12","3000"');
    expect(csv).not.toContain('"PLATINUM","8","2000"');
  });

  it('rejects access when the actor has no shop', async () => {
    shops.findOne.mockResolvedValue(null);
    await expect(service.overview({ role: 'vendor', id: 7 }, {})).rejects.toThrow('Vendor shop not found');
  });

  it('rejects a sub-vendor even if it knows the owner ID', async () => {
    await expect(service.overview({ role: 'vendor', roleType: 'sub-vendor', id: 8, main_vendor: 3 }, {}))
      .rejects.toThrow('Shop owner access required');
    expect(shops.findOne).not.toHaveBeenCalled();
  });
});
