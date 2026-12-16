import { MigrationInterface, QueryRunner, Table, TableColumn } from 'typeorm';

export class MultiCurrencyPricing1794787200000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    for (const table of ['products', 'product_history']) {
      if (!(await runner.hasColumn(table, 'price_currency')))
        await runner.addColumn(
          table,
          new TableColumn({
            name: 'price_currency',
            type: 'varchar',
            length: '3',
            isNullable: true,
          }),
        );
    }
    if (!(await runner.hasColumn('shops', 'currency_locked')))
      await runner.addColumn(
        'shops',
        new TableColumn({
          name: 'currency_locked',
          type: 'tinyint',
          default: '0',
        }),
      );
    if (!(await runner.hasColumn('orders', 'shopId')))
      await runner.addColumn(
        'orders',
        new TableColumn({ name: 'shopId', type: 'int', isNullable: true }),
      );
    if (!(await runner.hasColumn('orders_product', 'processing_fee')))
      await runner.addColumn(
        'orders_product',
        new TableColumn({
          name: 'processing_fee',
          type: 'double',
          default: '0',
        }),
      );
    if (!(await runner.hasColumn('orders_product', 'order_discount_amount')))
      await runner.addColumn(
        'orders_product',
        new TableColumn({
          name: 'order_discount_amount',
          type: 'double',
          default: '0',
        }),
      );
    // Derive ownership from existing order history, never from live catalog prices.
    await runner.query(
      'UPDATE shops s INNER JOIN product_history ph ON ph.shopId = s.id INNER JOIN orders_product op ON op.productId = ph.id SET s.currency_locked = 1',
    );
    await runner.query(
      'UPDATE orders o INNER JOIN (SELECT op.ordersId AS order_id, MIN(ph.shopId) AS shop_id FROM orders_product op INNER JOIN product_history ph ON ph.id = op.productId GROUP BY op.ordersId HAVING COUNT(DISTINCT ph.shopId) = 1) old_orders ON old_orders.order_id = o.id SET o.shopId = old_orders.shop_id WHERE o.shopId IS NULL',
    );
    for (const name of ['exchange_rate_sets', 'exchange_rate_changes']) {
      if (!(await runner.hasTable(name)))
        await runner.createTable(
          new Table({
            name,
            columns: [
              {
                name: 'id',
                type: 'int',
                isPrimary: true,
                ...(name.endsWith('changes')
                  ? {
                      isGenerated: true,
                      generationStrategy: 'increment' as const,
                    }
                  : {}),
              },
              { name: 'version', type: 'int', default: '0' },
              { name: 'rates', type: 'json' },
              { name: 'updated_by', type: 'int', isNullable: true },
              { name: 'updated_at', type: 'datetime', isNullable: true },
            ],
          }),
        );
    }
    await runner.query(
      `INSERT IGNORE INTO exchange_rate_sets (id, version, rates) VALUES (1, 0, '{"LKR":"1"}')`,
    );
  }
  async down(runner: QueryRunner): Promise<void> {
    await runner.dropTable('exchange_rate_changes');
    await runner.dropTable('exchange_rate_sets');
    await runner.dropColumn('orders_product', 'order_discount_amount');
    await runner.dropColumn('orders_product', 'processing_fee');
    await runner.dropColumn('orders', 'shopId');
    await runner.dropColumn('shops', 'currency_locked');
    for (const table of ['product_history', 'products'])
      await runner.dropColumn(table, 'price_currency');
  }
}
