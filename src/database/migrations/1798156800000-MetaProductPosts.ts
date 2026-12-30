import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class MetaProductPosts1798156800000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    if (!(await db.hasTable('meta_product_posts'))) {
      await db.createTable(
        new Table({
          name: 'meta_product_posts',
          columns: [
            {
              name: 'id',
              type: 'int',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'increment',
            },
            { name: 'vendor_id', type: 'int' },
            { name: 'shop_id', type: 'int' },
            { name: 'product_id', type: 'varchar', length: '36' },
            { name: 'page_id', type: 'varchar', length: '64' },
            { name: 'page_name', type: 'varchar', length: '255' },
            {
              name: 'fb_post_id',
              type: 'varchar',
              length: '128',
              isNullable: true,
            },
            {
              name: 'post_url',
              type: 'varchar',
              length: '512',
              isNullable: true,
            },
            { name: 'product_url', type: 'varchar', length: '512' },
            { name: 'status', type: 'varchar', length: '20' },
            { name: 'error_message', type: 'text', isNullable: true },
            {
              name: 'posted_at',
              type: 'datetime',
              precision: 6,
              isNullable: true,
            },
            {
              name: 'created_at',
              type: 'datetime',
              precision: 6,
              default: 'CURRENT_TIMESTAMP(6)',
            },
            {
              name: 'updated_at',
              type: 'datetime',
              precision: 6,
              default: 'CURRENT_TIMESTAMP(6)',
              onUpdate: 'CURRENT_TIMESTAMP(6)',
            },
          ],
        }),
      );

      await db.createIndex(
        'meta_product_posts',
        new TableIndex({
          name: 'UQ_meta_product_posts_vendor_product',
          columnNames: ['vendor_id', 'product_id'],
          isUnique: true,
        }),
      );

      await db.createIndex(
        'meta_product_posts',
        new TableIndex({
          name: 'IDX_meta_product_posts_vendor_status',
          columnNames: ['vendor_id', 'status'],
        }),
      );

      await db.createForeignKey(
        'meta_product_posts',
        new TableForeignKey({
          name: 'FK_meta_product_posts_vendor',
          columnNames: ['vendor_id'],
          referencedTableName: 'vendors',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );

      await db.createForeignKey(
        'meta_product_posts',
        new TableForeignKey({
          name: 'FK_meta_product_posts_shop',
          columnNames: ['shop_id'],
          referencedTableName: 'shops',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );

      await db.createForeignKey(
        'meta_product_posts',
        new TableForeignKey({
          name: 'FK_meta_product_posts_product',
          columnNames: ['product_id'],
          referencedTableName: 'products',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
    }
  }

  async down(db: QueryRunner): Promise<void> {
    if (await db.hasTable('meta_product_posts')) {
      await db.dropTable('meta_product_posts');
    }
  }
}
