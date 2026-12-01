import { MigrationInterface, QueryRunner } from 'typeorm';

export class CatalogProductDetails1796169600000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query('ALTER TABLE wholesale_catalog ADD details json NULL, ADD shortDescription text NULL');
    await db.query('ALTER TABLE products ADD catalog_details json NULL');
  }

  async down(db: QueryRunner) {
    await db.query('ALTER TABLE products DROP catalog_details');
    await db.query('ALTER TABLE wholesale_catalog DROP details, DROP shortDescription');
  }
}
