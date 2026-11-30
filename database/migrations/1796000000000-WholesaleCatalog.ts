import { MigrationInterface, QueryRunner } from 'typeorm';

export class WholesaleCatalog1796000000000 implements MigrationInterface {
  async up(db: QueryRunner) {
    // Match the referenced UUID column even on installations using a nondefault collation.
    const [productId] =
      await db.query(`SELECT CHARACTER_SET_NAME AS charset, COLLATION_NAME AS collationName
      FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='products' AND COLUMN_NAME='id'`);
    if (
      !productId ||
      ![productId.charset, productId.collationName].every((v) =>
        /^\w+$/.test(v),
      )
    )
      throw new Error('The existing marketplace products schema is required');
    const uuid = `VARCHAR(36) CHARACTER SET ${productId.charset} COLLATE ${productId.collationName}`;
    if (!(await db.hasColumn('vendors', 'wholesale_last_login')))
      await db.query(
        'ALTER TABLE vendors ADD wholesale_last_login DATETIME(6) NULL',
      );
    await db.query(`CREATE TABLE IF NOT EXISTS wholesale_operator (
      slot ENUM('main') PRIMARY KEY, vendor_id INT NOT NULL UNIQUE, FOREIGN KEY(vendor_id) REFERENCES vendors(id)
    ) ENGINE=InnoDB`);
    await db.query(`CREATE TABLE IF NOT EXISTS wholesale_catalog (
      product_id ${uuid} PRIMARY KEY, wholesale DECIMAL(14,2) NOT NULL, retail DECIMAL(14,2) NOT NULL,
      created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX(created_at,product_id),
      FOREIGN KEY(product_id) REFERENCES products(id)
    ) ENGINE=InnoDB`);
    await db.query(`CREATE TABLE IF NOT EXISTS wholesale_listing (
      shop_id INT NOT NULL, product_id ${uuid} NOT NULL, published BOOLEAN NOT NULL DEFAULT FALSE,
      title VARCHAR(200), description TEXT, images JSON, selling_price DECIMAL(14,2),
      PRIMARY KEY(shop_id,product_id), FOREIGN KEY(shop_id) REFERENCES shops(id),
      FOREIGN KEY(product_id) REFERENCES wholesale_catalog(product_id)
    ) ENGINE=InnoDB`);
    await db.query(`CREATE TABLE IF NOT EXISTS wholesale_variant (
      variant_id INT PRIMARY KEY, product_id ${uuid} NOT NULL, wholesale DECIMAL(14,2) NOT NULL,
      retail DECIMAL(14,2) NOT NULL, UNIQUE(product_id,variant_id),
      FOREIGN KEY(variant_id) REFERENCES product_attribute_combination(id),
      FOREIGN KEY(product_id) REFERENCES wholesale_catalog(product_id)
    ) ENGINE=InnoDB`);
    await db.query(`CREATE TABLE IF NOT EXISTS wholesale_variant_price (
      shop_id INT NOT NULL, product_id ${uuid} NOT NULL, variant_id INT NOT NULL, selling_price DECIMAL(14,2) NOT NULL,
      PRIMARY KEY(shop_id,product_id,variant_id),
      FOREIGN KEY(shop_id,product_id) REFERENCES wholesale_listing(shop_id,product_id),
      FOREIGN KEY(product_id,variant_id) REFERENCES wholesale_variant(product_id,variant_id)
    ) ENGINE=InnoDB`);
    await db.query(`CREATE TABLE IF NOT EXISTS wholesale_event (
      id BIGINT PRIMARY KEY AUTO_INCREMENT, kind VARCHAR(32) NOT NULL, product_id ${uuid} NOT NULL,
      shop_id INT, effective_price DECIMAL(14,2), storefront_link TEXT,
      created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
    ) ENGINE=InnoDB`);
    await db.query(`CREATE TABLE IF NOT EXISTS wholesale_notification (
      event_id BIGINT NOT NULL, recipient_type ENUM('admin','vendor') NOT NULL, recipient_id INT NOT NULL,
      read_at DATETIME(6), PRIMARY KEY(recipient_type,recipient_id,event_id),
      FOREIGN KEY(event_id) REFERENCES wholesale_event(id)
    ) ENGINE=InnoDB`);
  }
  async down(db: QueryRunner) {
    for (const table of [
      'notification',
      'event',
      'variant_price',
      'variant',
      'listing',
      'catalog',
      'operator',
    ])
      await db.query('DROP TABLE wholesale_' + table);
    await db.query('ALTER TABLE vendors DROP COLUMN wholesale_last_login');
  }
}
