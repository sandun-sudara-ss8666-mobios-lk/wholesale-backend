import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';

describe('reseller catalog', () => {
  it('lists published central-catalog products with vendor filters and pagination', async () => {
    const listing = {
      productId: 'listing-1',
      catalogProductId: 'master-1',
      productName: 'Canvas bag',
      resellerSellingPrice: '1250.00',
      suggestedMarketPrice: '1200.00',
      vendorId: 7,
      vendorName: 'Sample Vendor',
    };
    const db = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ total: '11' }])
        .mockResolvedValueOnce([listing]),
    } as any;
    const service = new CatalogService(db);

    const result = await service.resellerCatalog({
      vendorId: '7',
      search: 'Canvas',
      page: '2',
      limit: '5',
    });

    expect(result).toEqual({
      items: [listing],
      total: 11,
      page: 2,
      limit: 5,
    });
    expect(db.query.mock.calls[0][0]).toContain('p.status = 1');
    expect(db.query.mock.calls[0][1]).toEqual([
      7,
      '%Canvas%',
      '%Canvas%',
      '%Canvas%',
      '%Canvas%',
    ]);
    expect(db.query.mock.calls[1][1]).toEqual([
      7,
      '%Canvas%',
      '%Canvas%',
      '%Canvas%',
      '%Canvas%',
      5,
      5,
    ]);
  });

  it('rejects invalid vendor filters before querying', async () => {
    const db = { query: jest.fn() } as any;
    const service = new CatalogService(db);

    await expect(
      service.resellerCatalog({ vendorId: '1 OR 1=1' }),
    ).rejects.toThrow(BadRequestException);
    expect(db.query).not.toHaveBeenCalled();
  });

  it('only offers vendors with published reseller listings as filter options', async () => {
    const vendors = [{ id: 7, name: 'Sample Vendor', shopName: 'Sample Shop' }];
    const db = { query: jest.fn().mockResolvedValue(vendors) } as any;
    const service = new CatalogService(db);

    await expect(service.resellerCatalogVendors()).resolves.toEqual(vendors);
    expect(db.query.mock.calls[0][0]).toContain('p.status = 1');
    expect(db.query.mock.calls[0][0]).toContain('p.catalog_product_id IS NOT NULL');
  });

  it('restricts reseller catalog access to super admins', () => {
    const catalog = { resellerCatalog: jest.fn() } as any;
    const controller = new CatalogController(catalog, {} as any);

    expect(() =>
      controller.resellerCatalog({ user: { roleType: 'sub-admin' } }, {}),
    ).toThrow(ForbiddenException);
    expect(catalog.resellerCatalog).not.toHaveBeenCalled();
  });
});
