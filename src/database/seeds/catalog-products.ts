import dataSource from '../data-source';
import { CatalogProduct } from '../../wholesale/catalog.entity';
import { CatalogService } from '../../wholesale/catalog.service';

const products = [
  { name: 'Canvas Tote Bag', wholesale: 800, retail: 1200, stock: 25 },
  { name: 'Steel Water Bottle', wholesale: 1200, retail: 1750, stock: 18 },
  { name: 'Desk Organizer', wholesale: 950, retail: 1450, stock: 12 },
  { name: 'Cotton Tea Towel', wholesale: 350, retail: 550, stock: 40 },
  { name: 'A5 Notebook', wholesale: 420, retail: 650, stock: 30 },
  { name: 'Ceramic Coffee Mug', wholesale: 680, retail: 990, stock: 20 },
  { name: 'Laptop Sleeve', wholesale: 1600, retail: 2400, stock: 15 },
  { name: 'Bamboo Coaster Set', wholesale: 520, retail: 800, stock: 22 },
  { name: 'Travel Pouch', wholesale: 750, retail: 1150, stock: 16 },
  { name: 'Foldable Phone Stand', wholesale: 600, retail: 950, stock: 28 },
];

async function seed() {
  await dataSource.initialize();
  const runner = dataSource.createQueryRunner();
  try {
    const [lock] = await runner.query("SELECT GET_LOCK('test_catalog_product_seed', 30) AS acquired");
    if (Number(lock.acquired) !== 1) throw new Error('Another catalog seed is still running.');
    const catalog = new CatalogService(dataSource);
    let created = 0;
    for (const product of products) {
      const title = '[Test] ' + product.name;
      const seedKey = 'catalog-test/' + product.name.toLowerCase().replaceAll(' ', '-');
      const existing = await runner.manager.createQueryBuilder(CatalogProduct, 'p')
        .where("JSON_UNQUOTE(JSON_EXTRACT(p.details, '$.seedKey')) = :seedKey OR p.title = :title", { seedKey, title })
        .getCount();
      if (existing) continue;
      await catalog.write({
        title, wholesale: product.wholesale, retail: product.retail, stock: product.stock,
        description: product.name + ' sample for testing store listings.',
        details: { seedKey, status: 1 }, images: [], variants: [],
      });
      created++;
    }
    console.log(`Created ${created} test catalog products. Skipped ${products.length - created} existing products.`);
  } finally {
    try { await runner.query("SELECT RELEASE_LOCK('test_catalog_product_seed')"); }
    finally { await runner.release(); await dataSource.destroy(); }
  }
}

seed().catch(error => {
  console.error('Catalog seed failed:', error.message);
  process.exitCode = 1;
});
