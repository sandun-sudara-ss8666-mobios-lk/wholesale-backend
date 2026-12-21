import { MigrationInterface, QueryRunner } from 'typeorm';

export class WholesaleCatalog1796083200000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query('ALTER TABLE product_attribute_combination_history MODIFY price double NOT NULL');
    if (!(await db.hasTable('wholesale_catalog'))) await db.query(`CREATE TABLE wholesale_catalog (
      id varchar(36) PRIMARY KEY, title varchar(200) NOT NULL, description text NOT NULL,
      wholesale double NOT NULL, retail double NOT NULL, stock int NOT NULL,
      images json NOT NULL, variants json NOT NULL, categoryId int NULL,
      createdAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
    ) ENGINE=InnoDB`);
    if (!(await db.hasTable('wholesale_notification'))) await db.query(`CREATE TABLE wholesale_notification (
      id int AUTO_INCREMENT PRIMARY KEY, vendorId int NOT NULL, productId varchar(36) NOT NULL,
      productTitle varchar(200) NOT NULL, seen tinyint NOT NULL DEFAULT 0,
      createdAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX (vendorId, id)
    ) ENGINE=InnoDB`);
    if (!(await db.hasColumn('orders_product', 'catalog_stock_restored')))
      await db.query(
        'ALTER TABLE orders_product ADD catalog_stock_restored tinyint NOT NULL DEFAULT 0',
      );
    await db.query(
      'ALTER TABLE product_attribute_combination MODIFY price double NOT NULL',
    );
    if (!(await db.hasColumn('products', 'catalog_product_id')))
      await db.query(
        'ALTER TABLE products ADD catalog_product_id varchar(36) NULL',
      );
    const products = await db.getTable('products');
    if (!products?.indices.some(index => index.name === 'UQ_catalog_shop'))
      await db.query(
        'ALTER TABLE products ADD UNIQUE INDEX UQ_catalog_shop (catalog_product_id, shopId)',
      );
    if (!(await db.hasColumn('vendors', 'catalog_previous_login')))
      await db.query(
        'ALTER TABLE vendors ADD catalog_previous_login datetime(6) NULL',
      );
    if (!(await db.hasColumn('vendors', 'catalog_last_login')))
      await db.query(
        'ALTER TABLE vendors ADD catalog_last_login datetime(6) NULL',
      );
  }

  async down(db: QueryRunner) {
    await db.query('ALTER TABLE product_attribute_combination_history MODIFY price int NOT NULL');
    await db.query('ALTER TABLE orders_product DROP catalog_stock_restored');
    await db.query(
      'ALTER TABLE product_attribute_combination MODIFY price int NOT NULL',
    );
    await db.query(
      'ALTER TABLE vendors DROP catalog_previous_login, DROP catalog_last_login',
    );
    await db.query(
      'ALTER TABLE products DROP INDEX UQ_catalog_shop, DROP catalog_product_id',
    );
    await db.query('DROP TABLE wholesale_notification');
    await db.query('DROP TABLE wholesale_catalog');
  }
}
