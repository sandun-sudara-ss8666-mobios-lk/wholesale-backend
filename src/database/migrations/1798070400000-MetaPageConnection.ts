import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class MetaPageConnection1798070400000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    if (!(await db.hasTable('meta_oauth_states'))) {
      await db.createTable(
        new Table({
          name: 'meta_oauth_states',
          columns: [
            {
              name: 'id',
              type: 'int',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'increment',
            },
            { name: 'vendor_id', type: 'int' },
            { name: 'state_hash', type: 'varchar', length: '64' },
            { name: 'expires_at', type: 'datetime', precision: 6 },
            {
              name: 'used_at',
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
          ],
        }),
      );
      await db.createIndex(
        'meta_oauth_states',
        new TableIndex({
          name: 'UQ_meta_oauth_states_state_hash',
          columnNames: ['state_hash'],
          isUnique: true,
        }),
      );
      await db.createIndex(
        'meta_oauth_states',
        new TableIndex({
          name: 'IDX_meta_oauth_states_vendor_expires',
          columnNames: ['vendor_id', 'expires_at'],
        }),
      );
      await db.createForeignKey(
        'meta_oauth_states',
        new TableForeignKey({
          name: 'FK_meta_oauth_states_vendor',
          columnNames: ['vendor_id'],
          referencedTableName: 'vendors',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
    }

    if (!(await db.hasTable('meta_connections'))) {
      await db.createTable(
        new Table({
          name: 'meta_connections',
          columns: [
            {
              name: 'id',
              type: 'int',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'increment',
            },
            { name: 'vendor_id', type: 'int' },
            {
              name: 'meta_user_id',
              type: 'varchar',
              length: '64',
              isNullable: true,
            },
            {
              name: 'meta_user_name',
              type: 'varchar',
              length: '255',
              isNullable: true,
            },
            { name: 'encrypted_user_token', type: 'text' },
            {
              name: 'token_expires_at',
              type: 'datetime',
              precision: 6,
              isNullable: true,
            },
            { name: 'granted_permissions', type: 'json' },
            { name: 'connected_at', type: 'datetime', precision: 6 },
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
        'meta_connections',
        new TableIndex({
          name: 'UQ_meta_connections_vendor_id',
          columnNames: ['vendor_id'],
          isUnique: true,
        }),
      );
      await db.createForeignKey(
        'meta_connections',
        new TableForeignKey({
          name: 'FK_meta_connections_vendor',
          columnNames: ['vendor_id'],
          referencedTableName: 'vendors',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
    }

    if (!(await db.hasTable('meta_selected_pages'))) {
      await db.createTable(
        new Table({
          name: 'meta_selected_pages',
          columns: [
            {
              name: 'id',
              type: 'int',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'increment',
            },
            { name: 'vendor_id', type: 'int' },
            { name: 'connection_id', type: 'int' },
            { name: 'page_id', type: 'varchar', length: '64' },
            { name: 'page_name', type: 'varchar', length: '255' },
            {
              name: 'category',
              type: 'varchar',
              length: '255',
              isNullable: true,
            },
            { name: 'tasks', type: 'json' },
            { name: 'encrypted_page_token', type: 'text' },
            { name: 'selected_at', type: 'datetime', precision: 6 },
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
        'meta_selected_pages',
        new TableIndex({
          name: 'UQ_meta_selected_pages_vendor_id',
          columnNames: ['vendor_id'],
          isUnique: true,
        }),
      );
      await db.createIndex(
        'meta_selected_pages',
        new TableIndex({
          name: 'UQ_meta_selected_pages_page_id',
          columnNames: ['page_id'],
          isUnique: true,
        }),
      );
      await db.createForeignKey(
        'meta_selected_pages',
        new TableForeignKey({
          name: 'FK_meta_selected_pages_vendor',
          columnNames: ['vendor_id'],
          referencedTableName: 'vendors',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
      await db.createForeignKey(
        'meta_selected_pages',
        new TableForeignKey({
          name: 'FK_meta_selected_pages_connection',
          columnNames: ['connection_id'],
          referencedTableName: 'meta_connections',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
    }
  }

  async down(db: QueryRunner): Promise<void> {
    if (await db.hasTable('meta_selected_pages')) {
      await db.dropTable('meta_selected_pages');
    }
    if (await db.hasTable('meta_connections')) {
      await db.dropTable('meta_connections');
    }
    if (await db.hasTable('meta_oauth_states')) {
      await db.dropTable('meta_oauth_states');
    }
  }
}
