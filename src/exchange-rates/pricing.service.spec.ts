import { PricingService } from './pricing.service';

describe('catalog checkout', () => {
  const product = { product_id: 'master', qty: 1 };
  const shop = { id: 12, display_currency: 'LKR' };
  const master = { id: 'master', unit_price: 4, price_currency: 'USD', current_stock: 5, status: 1, is_approved: 'APPROVED', is_buy_enabled: true };
  const repo = { findOne: jest.fn(), manager: { findOne: jest.fn(), query: jest.fn(), getRepository: jest.fn() } };
  const service = new PricingService(repo as any, {snapshot: async () => ({})} as any);
  beforeEach(() => {
    jest.resetAllMocks();
    repo.findOne.mockResolvedValue(master);
    repo.manager.findOne.mockResolvedValue(shop);
    repo.manager.getRepository.mockReturnValue(repo);
  });

  it('requires the storefront slug before looking up products', async () => {
    await expect(service.quote({ product: [product] } as any)).rejects.toThrow(/slug/i);
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it('rejects a missing shop listing', async () => {
    repo.manager.query.mockResolvedValue([]);
    await expect(service.quote({ shop_slug: 'retailer', product: [product] } as any)).rejects.toThrow(/published/i);
  });
  const listing = { base_price: '125', base_floor: '95', title: 'Retail title', variant_id: null };
  const input = { shop_slug: 'retailer', product: [product] };

  it('honors the selling shop and effective LKR price under a checkout lock', async () => {
    repo.manager.query.mockResolvedValue([listing]);
    const quote = await service.quote(input, repo.manager as any);
    expect(repo.manager.query).toHaveBeenCalledWith(expect.stringContaining('FOR UPDATE'), [12, 'master']);
    expect(quote.lines[0]).toMatchObject({ name: 'Retail title', purchase_price: '125.00', source_currency: 'LKR' });
    expect(quote.shop_id).toBe(12);
  });

  it('applies the variant override and checks its own wholesale floor', async () => {
    const variation = { id: 8, stock: 3, price: 1 };
    repo.manager.getRepository.mockReturnValue({findOne: async () => variation});
    const row = { ...listing, variant_id: 8, variant_price: '159', variant_floor: '130' };
    repo.manager.query.mockResolvedValue([row]);
    const variantInput = { ...input, product: [{ ...product, variation_id: 8 }] };
    expect((await service.quote(variantInput)).lines[0].purchase_price).toBe('159.00');
    repo.manager.query.mockResolvedValue([{ ...row, variant_price: '129.99' }]);
    await expect(service.quote(variantInput)).rejects.toThrow(/price/i);
    await expect(service.quote(input)).rejects.toThrow(/variation/i);
  });

  it('rejects item discounts below the floor and returns a stock conflict', async () => {
    repo.manager.query.mockResolvedValue([listing]);
    repo.findOne.mockResolvedValue({ ...master, discount_type: 'FLAT', discount: 31 });
    await expect(service.quote(input)).rejects.toThrow(/discount/i);
    repo.findOne.mockResolvedValue({ ...master, current_stock: 0 });
    await expect(service.quote(input)).rejects.toMatchObject({ status: 409 });
  });
});
