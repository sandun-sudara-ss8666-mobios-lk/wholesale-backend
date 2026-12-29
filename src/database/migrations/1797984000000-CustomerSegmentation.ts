import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class CustomerSegmentation1797984000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.createTable(new Table({
      name: 'customer_segment_rules',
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
    await db.createIndex('customer_segment_rules', new TableIndex({
      name: 'UQ_customer_segment_shop_name', columnNames: ['shopId', 'segment'], isUnique: true,
    }));
    await db.createForeignKey('customer_segment_rules', new TableForeignKey({
      columnNames: ['shopId'], referencedTableName: 'shops', referencedColumnNames: ['id'], onDelete: 'CASCADE',
    }));
    await db.query('CREATE INDEX IDX_segment_orders_shop_user_status_date ON orders (shopId, userId, status, created_datetime)');
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query('DROP INDEX IDX_segment_orders_shop_user_status_date ON orders');
    await db.dropTable('customer_segment_rules');
  }
}
