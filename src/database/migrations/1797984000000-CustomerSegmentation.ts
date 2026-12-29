import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class CustomerSegmentation1797984000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    const tableName = 'customer_segment_rules';
    if (!(await db.hasTable(tableName))) {
      await db.createTable(new Table({
        name: tableName,
        columns: [
          { name: 'id', type: 'int', isPrimary: true, isGenerated: true, generationStrategy: 'increment' },
          { name: 'shopId', type: 'int' },
          { name: 'segment', type: 'varchar', length: '16' },
          { name: 'frequencyMin', type: 'int', isNullable: true },
          { name: 'frequencyMax', type: 'int', isNullable: true },
          { name: 'frequencyPeriod', type: 'varchar', length: '16', default: "'MONTH'" },
          { name: 'spendMin', type: 'decimal', precision: 15, scale: 2, isNullable: true },
          { name: 'spendPeriod', type: 'varchar', length: '16', default: "'MONTH'" },
        ],
      }));
    }

    const table = await db.getTable(tableName);
    if (!table || ['id', 'shopId', 'segment', 'frequencyMin', 'frequencyMax', 'frequencyPeriod', 'spendMin', 'spendPeriod'].some((name) => !table.findColumnByName(name))) {
      throw new Error(`${tableName} is missing a required column`);
    }

    const uniqueName = 'UQ_customer_segment_shop_name';
    const uniqueIndex = table.indices.find((index) => index.name === uniqueName);
    if (uniqueIndex) {
      if (!uniqueIndex.isUnique || uniqueIndex.columnNames.join(',') !== 'shopId,segment') {
        throw new Error(`${uniqueName} exists with a different definition`);
      }
    } else {
      await db.createIndex(tableName, new TableIndex({
        name: uniqueName, columnNames: ['shopId', 'segment'], isUnique: true,
      }));
    }

    const shopForeignKey = table.foreignKeys.find((key) => key.columnNames.includes('shopId'));
    if (shopForeignKey) {
      if (shopForeignKey.columnNames.join(',') !== 'shopId' || shopForeignKey.referencedTableName !== 'shops' || shopForeignKey.referencedColumnNames.join(',') !== 'id' || shopForeignKey.onDelete !== 'CASCADE') {
        throw new Error(`${tableName}.shopId has a different foreign key`);
      }
    } else {
      await db.createForeignKey(tableName, new TableForeignKey({
        columnNames: ['shopId'], referencedTableName: 'shops', referencedColumnNames: ['id'], onDelete: 'CASCADE',
      }));
    }

    const ordersIndexName = 'IDX_segment_orders_shop_user_status_date';
    const orders = await db.getTable('orders');
    const ordersIndex = orders?.indices.find((index) => index.name === ordersIndexName);
    if (ordersIndex) {
      if (ordersIndex.isUnique || ordersIndex.columnNames.join(',') !== 'shopId,userId,status,created_datetime') {
        throw new Error(`${ordersIndexName} exists with a different definition`);
      }
    } else {
      await db.query(`CREATE INDEX ${ordersIndexName} ON orders (shopId, userId, status, created_datetime)`);
    }
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query('DROP INDEX IDX_segment_orders_shop_user_status_date ON orders');
    await db.dropTable('customer_segment_rules');
  }
}
