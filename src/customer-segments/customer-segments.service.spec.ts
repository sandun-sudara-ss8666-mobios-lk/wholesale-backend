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
    query.mockResolvedValue([
      { id: 1, name: 'One', email: 'one@example.test', phone: null, user_type: 'GUEST', monthCount: '10', allCount: '12', monthSpend: '2500', allSpend: '3000', lastActive: null },
      { id: 2, name: 'Two', email: 'two@example.test', phone: null, user_type: 'NON_CORPORATE', monthCount: '0', allCount: '3', monthSpend: '0', allSpend: '100', lastActive: null },
    ]);
  });

  it('uses the authenticated vendor shop and returns disjoint counts', async () => {
    const result = await service.overview({ role: 'vendor', id: 3 }, { segment: 'PLATINUM' });
    expect(shops.findOne).toHaveBeenCalledWith(expect.objectContaining({ where: { vendor: { id: 3 }, is_deleted: false } }));
    expect(query.mock.calls[0][1][4]).toBe(9);
    expect(query.mock.calls[0][1][5]).toBe(3);
    expect(query.mock.calls[0][0]).toContain('o.userId IS NOT NULL');
    expect(result.counts.PLATINUM).toBe(1);
    expect(result.counts.UNSEGMENTED).toBe(1);
    expect(result.customers.map((item) => item.id)).toEqual([1]);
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
