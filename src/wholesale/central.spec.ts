import { centralInput } from './central-input';

const product = { title: 'Tea', wholesale: 50, retail: 75, stock: 4 };

describe('central catalog input', () => {
  it('preserves fractional LKR prices', () => {
    expect(centralInput({ ...product, retail: 75.25 }, true).retail).toBe(
      75.25,
    );
  });
  it.each([
    { retail: 49 },
    { stock: -1 },
    { wholesale: 1.234 },
    { currency: 'USD' },
    { id: 'legacy' },
  ])('rejects invalid master data %j', (change) => {
    expect(() => centralInput({ ...product, ...change }, true)).toThrow();
  });
  it('checks each variant independently', () => {
    expect(() =>
      centralInput(
        {
          ...product,
          variants: [{ variation: 'Red', stock: 2, wholesale: 5, retail: 4 }],
        },
        true,
      ),
    ).toThrow();
  });
  it('accepts a stock-only patch to a specific variant', () => {
    expect(
      centralInput({ variants: [{ id: 1, stock: 0 }] }, false).variants,
    ).toEqual([{ id: 1, stock: 0 }]);
  });
  it('accepts the shared editor metadata and rejects inventory fields in its metadata object', () => {
    expect(centralInput({
      ...product,
      productFields: { short_description: 'Loose leaf', is_buy_enabled: true },
      relations: { product_type: 2, brand: null },
      specifications: [{ name: 'Weight', value: '250g' }],
      attributeValues: [{ attributeId: 1, values: ['Large'] }],
      variants: [],
      replaceVariants: true,
    }, true).relations).toEqual({ product_type: 2, brand: null });
    expect(() => centralInput({ productFields: { current_stock: 100 } }, false)).toThrow();
  });
});

import { CentralService } from './central.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

describe('central catalog access boundaries', () => {
  function serviceWithRows(...rows: unknown[][]) {
    const tx = { query: jest.fn(async () => rows.shift() ?? []) };
    const service = new CentralService({
      transaction: (work) => work(tx),
    } as any);
    return { service, tx };
  }
  it.each([
    { id: 1, role: 'admin', roleType: 'sub-admin' },
    { id: 1, role: 'vendor', roleType: 'sub-vendor' },
    { id: 1, role: 'vendor', roleType: 'vendor', tokenType: 'refresh' },
  ])('rejects delegated or refresh credentials', async (actor) => {
    const { service, tx } = serviceWithRows([{ id: 1 }]);
    await expect(service.write(actor, product)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(tx.query).not.toHaveBeenCalled();
  });
  it('requires a database-backed operator assignment', async () => {
    const { service } = serviceWithRows([]);
    await expect(
      service.write({ id: 1, role: 'vendor', roleType: 'vendor' }, product),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rejects attempts to assign oneself as operator from a vendor account', async () => {
    const { service } = serviceWithRows([{ id: 1 }]);
    await expect(
      service.createMainVendor(
        { id: 1, role: 'vendor', roleType: 'vendor' },
        {},
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('refuses edits when a product has no wholesale membership', async () => {
    const { service } = serviceWithRows([{ id: 1 }], []);
    await expect(
      service.write(
        { id: 1, role: 'admin', roleType: 'admin' },
        { stock: 2 },
        'legacy',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
