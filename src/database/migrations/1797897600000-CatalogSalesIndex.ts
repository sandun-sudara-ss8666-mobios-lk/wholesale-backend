import { MigrationInterface, QueryRunner } from 'typeorm';

export class CatalogSalesIndex1797897600000 implements MigrationInterface {
  async up(db: QueryRunner) {
    const indexName = 'IDX_product_history_original_product_id';
    const table = await db.getTable('product_history');
    const existingIndex = table?.indices.find((index) => index.name === indexName);

    if (existingIndex) {
      if (
        existingIndex.isUnique ||
        existingIndex.columnNames.length !== 1 ||
        existingIndex.columnNames[0] !== 'original_product_id'
      ) {
        throw new Error(`${indexName} exists with a different definition`);
      }
      return;
    }

    await db.query(
      `CREATE INDEX ${indexName} ON product_history (original_product_id)`,
    );
  }

  async down(db: QueryRunner) {
    await db.query(
      'DROP INDEX IDX_product_history_original_product_id ON product_history',
    );
  }
}
