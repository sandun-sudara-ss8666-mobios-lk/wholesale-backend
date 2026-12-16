import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveProductType1797206400000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    for (const name of ['products', 'product_history']) {
      const table = await db.getTable(name);
      if (!table?.findColumnByName('productTypeId')) continue;
      for (const fk of table.foreignKeys.filter(key => key.columnNames.includes('productTypeId'))) {
        await db.dropForeignKey(name, fk);
      }
      await db.dropColumn(name, 'productTypeId');
    }
    await db.dropTable('product_type', true);
    if (await db.hasColumn('bundle_package', 'service_count')) {
      await db.dropColumn('bundle_package', 'service_count');
    }
    for (const [table, column] of [['products', 'catalog_details'], ['wholesale_catalog', 'details']]) {
      if (await db.hasColumn(table, column)) {
        await db.query(`UPDATE ${table} SET ${column} = JSON_REMOVE(${column}, '$.productType', '$.product_type_id')
          WHERE JSON_CONTAINS_PATH(${column}, 'one', '$.productType', '$.product_type_id')`);
      }
    }
  }

  async down(): Promise<void> {
    throw new Error('Original product type assignments require a pre-migration backup.');
  }
}
