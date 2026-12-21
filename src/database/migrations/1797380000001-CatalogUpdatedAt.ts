import { MigrationInterface, QueryRunner } from 'typeorm';

export class CatalogUpdatedAt1797380000001 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    if (await db.hasColumn('wholesale_catalog', 'updatedAt')) return;
    await db.query(
      'ALTER TABLE wholesale_catalog ADD updatedAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)',
    );
    await db.query('UPDATE wholesale_catalog SET updatedAt = createdAt');
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query('ALTER TABLE wholesale_catalog DROP COLUMN updatedAt');
  }
}
