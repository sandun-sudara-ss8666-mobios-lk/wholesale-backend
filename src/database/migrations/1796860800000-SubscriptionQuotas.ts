import { MigrationInterface, QueryRunner } from 'typeorm';

export class SubscriptionQuotas1796860800000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    // Backfill before removing the source columns. Existing display text is preserved.
    for (const [key, name, column] of [
      ['product_limit', 'Product Count', 'product_count'],
      ['banner_limit', 'Banner Count', 'banner_count'],
    ]) {
      if (!(await db.hasColumn('subscription_plan', column))) continue;
      await db.query(
        "INSERT INTO subscription_feature (feature_key, name, value_type, version) VALUES (?, ?, 'integer', 1) ON DUPLICATE KEY UPDATE feature_key = VALUES(feature_key)",
        [key, name],
      );
      await db.query(
        `INSERT INTO subscription_plan_feature (plan_id, feature_id, value_integer, version)
         SELECT p.id, f.id, p.${column}, 1 FROM subscription_plan p
         JOIN subscription_feature f ON f.feature_key = ?
         ON DUPLICATE KEY UPDATE value_integer = VALUES(value_integer)`, [key],
      );
    }
    const retired = "'service_limit','featured_product_limit','new_product_limit'";
    await db.query(`DELETE a FROM subscription_plan_feature a JOIN subscription_feature f
      ON a.feature_id = f.id WHERE f.feature_key IN (${retired})`);
    await db.query(`DELETE FROM subscription_feature WHERE feature_key IN (${retired})`);
    for (const column of ['product_count', 'banner_count', 'service_count', 'feature_product_count', 'new_product_count']) {
      if (await db.hasColumn('subscription_plan', column)) {
        await db.query(`ALTER TABLE subscription_plan DROP COLUMN ${column}`);
      }
    }
  }

  async down(): Promise<void> {
    throw new Error('Retired quota assignments cannot be reconstructed. Restore a pre-migration backup to roll back.');
  }
}
