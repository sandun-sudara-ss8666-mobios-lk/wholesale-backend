import { ConflictException } from '@nestjs/common';
import { isSameCatalogProduct } from './catalog-duplicate';
import { CatalogService } from './catalog.service';

describe('central catalog duplicate detection', () => {
  const baseBody = {
    title: 'Wireless Headphones',
    shortDescription: 'Over-ear ANC headphones',
    description: '40 hours battery life',
    wholesale: 8500,
    retail: 12500,
    stock: 100,
    categoryId: 1,
    images: ['https://example.com/a.jpg'],
    variants: [],
    details: {
      subCategory: { value: '10', label: 'Audio' },
      brand: { value: '5', label: 'SoundMax' },
      productSKU: 'SM-001',
      unit: 'piece',
      specifications: [{ specification: 'Battery', details: '40h' }],
    },
  };

  it('treats products with identical name and details as duplicates even when case/whitespace or stock differ', () => {
    const existing = {
      ...baseBody,
      stock: 42,
      title: '  wireless headphones ',
    };
    expect(isSameCatalogProduct(existing, baseBody)).toBe(true);
  });

  it('allows products with the same name when details differ', () => {
    const differentBrand = {
      ...baseBody,
      details: {
        ...baseBody.details,
        brand: { value: '6', label: 'OtherBrand' },
      },
    };
    const differentPrice = { ...baseBody, retail: 13500 };

    expect(isSameCatalogProduct(baseBody, differentBrand)).toBe(false);
    expect(isSameCatalogProduct(baseBody, differentPrice)).toBe(false);
  });

  it('rejects creating a duplicate catalog product with ConflictException', async () => {
    const qb = {
      where: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([{ id: 'existing-1', ...baseBody }]),
    };
    const tx = {
      create: jest.fn((_, data) => ({ ...(data || {}) })),
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      save: jest.fn(),
      query: jest.fn(),
    };
    const db = {
      transaction: jest.fn(async (cb) => cb(tx)),
    } as any;

    const service = new CatalogService(db);

    await expect(service.write(baseBody)).rejects.toThrow(ConflictException);
    expect(tx.save).not.toHaveBeenCalled();
  });

  it('creates the product when same-title rows have different details', async () => {
    const qb = {
      where: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([
        {
          id: 'existing-1',
          ...baseBody,
          retail: 9999,
        },
      ]),
    };
    const tx = {
      create: jest.fn(() => ({})),
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      save: jest.fn(async (row) => {
        row.id = 'new-1';
        return row;
      }),
      query: jest.fn(),
    };
    const db = {
      transaction: jest.fn(async (cb) => cb(tx)),
    } as any;

    const service = new CatalogService(db);
    const created = await service.write(baseBody);

    expect(created.id).toBe('new-1');
    expect(tx.save.mock.calls.filter(([row])=>row.title===baseBody.title)).toHaveLength(1);
  });
});
