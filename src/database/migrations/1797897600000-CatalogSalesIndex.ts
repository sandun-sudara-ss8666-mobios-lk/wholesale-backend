import { MigrationInterface, QueryRunner } from 'typeorm';

export class CatalogSalesIndex1797897600000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(
      'CREATE INDEX IDX_product_history_original_product_id ON product_history (original_product_id)',
    );
  }

  async down(db: QueryRunner) {
    await db.query(
      'DROP INDEX IDX_product_history_original_product_id ON product_history',
    );
  }
}
