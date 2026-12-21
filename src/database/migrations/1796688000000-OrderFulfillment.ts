import { MigrationInterface, QueryRunner } from 'typeorm';
const original =
  "'PENDING','PACKAGING','OUT_OF_DELIVERY','RETURNED','FAILED_TO_DELIVER','CANCELED','DELIVERED','COMPLETED'";

export class OrderFulfillment1796688000000 implements MigrationInterface {
  async up(db: QueryRunner) {
    // This migration's columns are already part of the current entity schema. A
    // database created before migration tracking may therefore be fully upgraded.
    if (await db.hasColumn('orders', 'status_history')) return;

    for (const table of ['orders', 'orders_product']) {
      await db.query(
        `ALTER TABLE ${table} MODIFY status ENUM(${original + ",'CONFIRMED','PROCESSING','DISPATCHED'"}) NOT NULL DEFAULT 'PENDING'`,
      );
    }
    await db.query(
      'ALTER TABLE orders MODIFY tracking_id varchar(100) NULL, ADD UNIQUE (tracking_id), ADD UNIQUE (order_id), CHANGE koombiyo_waybill waybill_number varchar(50) NULL, ADD UNIQUE (waybill_number), DROP delivery_provider, ADD status_history JSON NOT NULL, ADD currency varchar(3) NOT NULL',
    );
    await db.query(
      'ALTER TABLE orders_product ADD hold_stock int NOT NULL DEFAULT 0, ADD wholesale_unit_charge decimal(15,2) NOT NULL, DROP catalog_stock_restored',
    );
    await db.query(
      'ALTER TABLE shipping_address ADD district_id int NULL, ADD city_id int NULL',
    );
    await db.query(
      'CREATE TABLE order_delivery (order_id int PRIMARY KEY, cod_due decimal(15,2) NOT NULL, collected decimal(15,2), outbound_fee decimal(15,2), return_fee decimal(15,2), remitted decimal(15,2), refunded decimal(15,2), FOREIGN KEY (order_id) REFERENCES orders(id))',
    );
  }

  async down(db: QueryRunner) {
    for (const table of ['orders', 'orders_product']) {
      await db.query(
        `ALTER TABLE ${table} MODIFY status ENUM(${original}) NOT NULL DEFAULT 'PENDING'`,
      );
    }
    await db.query('DROP TABLE order_delivery');
    await db.query(
      'ALTER TABLE shipping_address DROP district_id, DROP city_id',
    );
    await db.query(
      'ALTER TABLE orders_product DROP hold_stock, DROP wholesale_unit_charge, ADD catalog_stock_restored tinyint NOT NULL DEFAULT 0',
    );
    await db.query(
      'ALTER TABLE orders DROP INDEX order_id, DROP INDEX tracking_id, MODIFY tracking_id varchar(100) NOT NULL, DROP INDEX waybill_number, CHANGE waybill_number koombiyo_waybill varchar(50) NULL, ADD delivery_provider varchar(30), DROP status_history, DROP currency',
    );
  }
}
