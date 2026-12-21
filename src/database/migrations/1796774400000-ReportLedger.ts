import { MigrationInterface, QueryRunner } from 'typeorm';
export class ReportLedger1796774400000 implements MigrationInterface {
  async up(db: QueryRunner) {
    if (await db.hasColumn('order_delivery', 'fee_offset')) return;

    await db.query(
      'ALTER TABLE order_delivery ADD fee_offset decimal(15,2) NULL',
    );
    await db.query(
      'CREATE TABLE report_event (id int AUTO_INCREMENT PRIMARY KEY, at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), shopId int NULL, orderId int NULL, currency varchar(3) NULL, kind varchar(32) NOT NULL, actor int NULL, reference varchar(120) NULL UNIQUE, detail json NOT NULL, INDEX(shopId,currency,at), INDEX(orderId,id))',
    );
    await db.query(
      'CREATE TABLE private_catalog_cost (catalogId varchar(36) PRIMARY KEY, unitCost decimal(15,2) NOT NULL, reorderLevel int NOT NULL DEFAULT 0)',
    );
    await db.query(`INSERT INTO report_event (kind,detail) SELECT 'RECEIPT',
     JSON_OBJECT('catalogId',id,'qty',stock,'before',0,'after',stock,'reason','Opening inventory at report rollout') FROM wholesale_catalog`);
  }
  async down(db: QueryRunner) {
    await db.query('ALTER TABLE order_delivery DROP fee_offset');
    await db.query('DROP TABLE private_catalog_cost');
    await db.query('DROP TABLE report_event');
  }
}
