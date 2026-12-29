import { MigrationInterface, QueryRunner } from 'typeorm';

export class BundlePaymentSnapshot1798520000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    const payments = await runner.getTable('payments');
    const snapshot = payments?.findColumnByName('bundle_snapshot');
    if (snapshot) {
      if (snapshot.type !== 'json' || !snapshot.isNullable) {
        throw new Error('payments.bundle_snapshot exists with a different definition');
      }
      return;
    }

    await runner.query('ALTER TABLE payments ADD bundle_snapshot JSON NULL');
  }
  async down(runner: QueryRunner): Promise<void> {
    await runner.query('ALTER TABLE payments DROP COLUMN bundle_snapshot');
  }
}
