// Only connects to the named disposable localhost server. Each run owns a fresh schema.
import { strict as assert } from 'assert';
import { randomBytes } from 'crypto';
import { createConnection } from 'mysql2/promise';
import { DataSource } from 'typeorm';
import { CentralService } from '../src/wholesale/central.service';
import { WholesaleCatalogService } from '../src/wholesale/wholesale-catalog.service';
import { VendorService } from '../src/vendor/vendor.service';
import { Vendor } from '../src/vendor/entities/vendor.entity';
import { Product } from '../src/product/entities/product.entity';
import { LegacyStorefrontService } from '../src/product/legacy-storefront.service';
import { Orders } from '../src/orders/entities/order.entity';
import { OrdersService } from '../src/orders/orders.service';
import { ProductHistoryService } from '../src/product-history/product-history.service';
import { PricingService } from '../src/exchange-rates/pricing.service';
import { User } from '../src/user/entities/user.entity';

async function verify(db: DataSource) {
  // Insert minimal legacy-account fixtures. MySQL supplies unused mandatory profile fields.
  await db.query(
    "INSERT IGNORE INTO vendors(id,email,phone,status) VALUES (1,'main@test','1','ACTIVE'),(2,'a@test','2','ACTIVE'),(3,'b@test','3','ACTIVE')",
  );
  await db.query(
    "INSERT IGNORE INTO shops(id,slug,vendorId) VALUES (2,'shop-a',2),(3,'shop-b',3)",
  );
  await db.query(
    "INSERT IGNORE INTO admin_roles(id,name,status) VALUES (1,'Super Admin',1)",
  );
  await db.query(
    'INSERT IGNORE INTO admins(id,adminRoleIdId,status,is_deleted) VALUES (1,1,1,0)',
  );
  await db.query(
    "INSERT IGNORE INTO users(id,email) VALUES (1,'customer@test')",
  );
  const central = new CentralService(db);
  const catalog = new WholesaleCatalogService(db);
  const storefront = new LegacyStorefrontService(db, catalog);
  const admin = { id: 1, role: 'admin', roleType: 'admin' };
  const vendor = (id: number) => ({ id, role: 'vendor', roleType: 'vendor' });
  const accounts = await Promise.allSettled(
    [1, 2].map((number) =>
      central.createMainVendor(admin, {
        f_name: 'Main',
        l_name: 'Vendor',
        email: `operator${number}@example.test`,
        phone: `077000000${number}`,
        password: 'qa-password',
      }),
    ),
  );
  const created = accounts.filter((account) => account.status === 'fulfilled');
  assert.equal(created.length, 1);
  const rejected = accounts.find((account) => account.status === 'rejected');
  assert.equal(rejected.reason.status, 409);
  const { vendorId } = created[0].value;
  assert.equal(
    (await db.query('SELECT id FROM shops WHERE vendorId=?', [vendorId]))
      .length,
    0,
  );
  await assert.rejects(central.write(vendor(2), { stock: 100 }), {
    status: 403,
  });
  const login = Object.assign(Object.create(VendorService.prototype), {
    vendorRepository: db.getRepository(Vendor),
  });
  const capture = () => login.withLoginCutoff(2, async (cutoff) => cutoff);
  assert.equal(await capture(), null);
  await db.query(
    "UPDATE vendors SET wholesale_last_login='2026-11-23 09:00:00' WHERE id=2",
  );
  const { product_id: id } = await central.write(vendor(vendorId), {
    title: 'Tea',
    stock: 1,
    wholesale: 50,
    retail: 75,
  });
  await db.query(
    "UPDATE wholesale_catalog SET created_at='2026-11-23 15:00:00' WHERE product_id=?",
    [id],
  );
  const cutoff = await capture();
  assert.equal(cutoff, '2026-11-23T09:00:00.000000Z');
  await capture();
  assert.equal(
    (await catalog.read(2, { newOnly: true }, false, cutoff)).total,
    1,
  );
  assert.equal(
    (await catalog.read(2, { newOnly: true }, false, null)).total,
    0,
  );
  assert.equal((await catalog.read(2, {}, false, null, id)).published, false);
  await assert.rejects(catalog.read(2, {}, true, null, id), { status: 404 });
  await assert.rejects(storefront.detail({ slug: 'shop-a', product_id: id }), {
    status: 404,
  });
  assert.equal((await storefront.list({ slug: 'shop-a' })).total, 0);
  await assert.rejects(catalog.edit(2, id, vendor(3), { published: true }), {
    status: 403,
  });
  await assert.rejects(catalog.edit(2, id, vendor(2), { stock: 100 }), { status: 400 });
  await assert.rejects(catalog.edit(2, id, vendor(2), {
    variants: [{ id: 1, sellingPrice: 75, stock: 100 }],
  }), { status: 400, message: 'Variant listing accepts only id and sellingPrice' });
  await Promise.all(
    [1, 2].map(() => catalog.edit(2, id, vendor(2), { published: true })),
  );
  const [event] = await db.query(
    "SELECT COUNT(*) AS n,MAX(storefront_link) AS link FROM wholesale_event WHERE kind='published'",
  );
  assert.equal(Number(event.n), 1);
  assert.equal(
    event.link,
    'https://shop-a.shopbuddy.lk/products/' + id + '/' + id,
  );
  await catalog.edit(3, id, vendor(3), {
    published: true,
    title: 'B tea',
    sellingPrice: 85,
  });
  const a = await catalog.read(2, {}, true, null, id);
  const b = await catalog.read(3, {}, true, null, id);
  assert.equal(a.title, 'Tea');
  assert.equal(b.title, 'B tea');
  assert.equal(Number(a.sellingPrice), 75);
  assert.equal(Number(b.sellingPrice), 85);
  assert.equal('wholesale' in a, false);
  assert.equal(
    Number(
      (await storefront.detail({ slug: 'shop-b', product_id: id })).unit_price,
    ),
    85,
  );
  assert.equal((await storefront.list({ slug: 'shop-a' })).data[0].name, 'Tea');
  const orders: OrdersService = Object.assign(
    Object.create(OrdersService.prototype),
    {
      ordersRepository: db.getRepository(Orders),
      userRepository: db.getRepository(User),
      pricingService: new PricingService(db.getRepository(Product), {
        snapshot: async () => null,
      } as any),
      productHistoryService: new ProductHistoryService(null, null),
      handlePostOrderIntegrations: async () => ({}),
    },
  );
  const requests = await Promise.all(
    ['shop-a', 'shop-b'].map(async (shop_slug) => {
      const dto: any = {
        shop_slug,
        shipping_method: 'PICK_UP',
        billing: { email: 'customer@test' },
        payment_method: 'CASH',
        product: [{ product_id: id, qty: 1 }],
      };
      dto.quote_token = (await orders.quote(dto)).quote_token;
      return dto;
    }),
  );
  const results = await Promise.allSettled(
    requests.map((dto) =>
      orders.create(dto, { id: 1, role: 'user', roleType: 'user' }),
    ),
  );
  const failures = results.filter(
    (r): r is PromiseRejectedResult => r.status === 'rejected',
  );
  for (const failure of failures)
    if (failure.reason?.status !== 409) throw failure.reason;
  assert.equal(failures.length, 1);
  const [stock] = await db.query(
    'SELECT current_stock FROM products WHERE id=?',
    [id],
  );
  assert.equal(stock.current_stock, 0);
  const saved = await db.query(
    'SELECT o.shopId,op.purchase_price FROM orders o JOIN orders_product op ON op.ordersId=o.id',
  );
  assert.equal(saved.length, 1);
  assert.equal(
    Number(saved[0].purchase_price),
    saved[0].shopId === 2 ? 75 : 85,
  );
}

async function main() {
  const port = Number(process.env.WHOLESALE_QA_PORT);
  assert(
    Number.isInteger(port) && port > 0 && port <= 65535,
    'Set WHOLESALE_QA_PORT',
  );
  const connection = {
    host: '127.0.0.1',
    port,
    user: 'root',
    password: 'wholesale_qa',
  };
  const client = await createConnection({
    ...connection,
    database: 'wholesale_qa',
  });
  const database = 'wholesale_qa_' + randomBytes(8).toString('hex');
  const db = new DataSource({
    type: 'mysql',
    connectorPackage: 'mysql2',
    ...connection,
    username: connection.user,
    database,
    timezone: 'Z',
    entities: ['src/**/*.entity.ts'],
    migrations: ['database/migrations/*.ts'],
  });
  try {
    await client.query('CREATE DATABASE ??', [database]);
    try {
      await db.initialize();
      await db.synchronize();
      assert.equal((await db.runMigrations()).length, 1);
      assert.equal((await db.runMigrations()).length, 0);
      await verify(db);
      console.log(
        'Disposable MySQL migration, catalog, login cutoff, publication and competing orders passed.',
      );
    } finally {
      if (db.isInitialized) await db.destroy();
      await client.query('DROP DATABASE ??', [database]);
    }
  } finally {
    await client.end();
  }
}
main().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
