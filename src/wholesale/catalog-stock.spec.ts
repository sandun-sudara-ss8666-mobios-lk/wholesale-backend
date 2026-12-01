import { BadRequestException, ConflictException } from '@nestjs/common';
import { changeCatalogStock } from './catalog-stock';

describe('shared catalog inventory', () => {
  const listing = {
    catalog_product_id: 'catalog-id',
    combination: [{ id: 42, variation: 'Medium' }],
  } as any;

  function setup(medium: number) {
    const row = {
      id: 'catalog-id',
      stock: medium + 2,
      variants: [
        { name: 'Medium', stock: medium },
        { name: 'Large', stock: 2 },
      ],
    };
    const manager = {
      findOne: jest.fn().mockResolvedValue(row),
      save: jest.fn(),
      update: jest.fn(),
      query: jest.fn(),
    } as any;
    return { manager, row };
  }

  it('consumes only the selected variant and synchronizes shop availability', async () => {
    const { manager, row } = setup(1);
    await changeCatalogStock(manager, listing, 42, -1);
    expect(row.stock).toBe(2);
    expect(row.variants.map((v) => v.stock)).toEqual([0, 2]);
    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      { catalog_product_id: row.id },
      { current_stock: 2 },
    );
    await expect(changeCatalogStock(manager, listing, 42, -1)).rejects.toThrow(
      ConflictException,
    );
    expect(manager.save).toHaveBeenCalledTimes(1);
  });

  it('rejects missing and foreign variation IDs', async () => {
    const { manager } = setup(1);
    for (const id of [null, 100])
      await expect(
        changeCatalogStock(manager, listing, id, -1),
      ).rejects.toThrow(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('restores the same variant after a rejected purchase', async () => {
    const { manager, row } = setup(0);
    await changeCatalogStock(manager, listing, 42, 1);
    expect(row.stock).toBe(3);
    expect(row.variants[0].stock).toBe(1);
  });
});
