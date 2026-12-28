import { Shop } from '../shop/entities/shop.entity';
import { CatalogService } from './catalog.service';

function setup(products = [{ id: 'first' }, { id: 'second' }]) {
  const builder = {
    getManyAndCount: async () => [products, products.length],
    getRawMany: async () => [{ sourceId: 'first', shopCount: '2' }],
    getMany: async () => [],
  };
  for (const method of [
    'leftJoin',
    'innerJoin',
    'leftJoinAndSelect',
    'select',
    'addSelect',
    'where',
    'andWhere',
    'groupBy',
    'orderBy',
    'addOrderBy',
    'skip',
    'take',
  ]) {
    builder[method] = () => builder;
  }
  const query = jest
    .fn()
    .mockResolvedValue([
      { catalogId: 'first', portalUnitsSold: '17', shopUnitsSold: '4' },
    ]);
  const service = new CatalogService({
    manager: {
      createQueryBuilder: () => builder,
      findOneBy: async () => ({}),
    },
    query,
  } as any);
  return { service, query };
}

describe('master catalog sales', () => {
  it('returns numeric portal units and keeps adoption counts separate', async () => {
    const { service, query } = setup();
    const { items } = await service.list({ shopId: 42 });
    expect(items[0]).toMatchObject({ portalUnitsSold: 17, shopCount: 2 });
    expect(items[0]).not.toHaveProperty('shopUnitsSold');
    expect(items[1]).toMatchObject({ portalUnitsSold: 0, shopCount: 0 });
    expect(query.mock.calls[0][1]).toEqual([null, 'first', 'second']);
  });

  it('uses the verified shop and aggregates the page in one query', async () => {
    const { service, query } = setup();
    const { items } = await service.list({ shopId: 99 }, { id: 7 } as Shop, 1);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, args] = query.mock.calls[0];
    expect(args).toEqual([7, 'first', 'second']);
    expect(sql).toContain('SUM(op.qty)');
    expect(sql).toContain("o.status IN ('DELIVERED', 'HAND_OVER')");
    expect(sql).toContain('GROUP BY p.catalog_product_id');
    expect(items[0]).toMatchObject({ portalUnitsSold: 17, shopUnitsSold: 4 });
    expect(items[1]).toMatchObject({ portalUnitsSold: 0, shopUnitsSold: 0 });
  });

  it('skips the sales query for empty pages', async () => {
    const { service, query } = setup([]);
    expect(await service.list({})).toEqual({ items: [], total: 0 });
    expect(query).not.toHaveBeenCalled();
  });
});
