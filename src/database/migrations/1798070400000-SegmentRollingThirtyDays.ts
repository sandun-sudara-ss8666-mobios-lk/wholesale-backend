import { MigrationInterface, QueryRunner } from 'typeorm';

export class SegmentRollingThirtyDays1798070400000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query("UPDATE customer_segment_rules SET frequencyPeriod = 'LAST_30_DAYS' WHERE frequencyPeriod = 'MONTH'");
    await db.query("UPDATE customer_segment_rules SET spendPeriod = 'LAST_30_DAYS' WHERE spendPeriod = 'MONTH'");
    await db.query("ALTER TABLE customer_segment_rules MODIFY frequencyPeriod varchar(16) NOT NULL DEFAULT 'LAST_30_DAYS', MODIFY spendPeriod varchar(16) NOT NULL DEFAULT 'LAST_30_DAYS'");
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query("UPDATE customer_segment_rules SET frequencyPeriod = 'MONTH' WHERE frequencyPeriod = 'LAST_30_DAYS'");
    await db.query("UPDATE customer_segment_rules SET spendPeriod = 'MONTH' WHERE spendPeriod = 'LAST_30_DAYS'");
    await db.query("ALTER TABLE customer_segment_rules MODIFY frequencyPeriod varchar(16) NOT NULL DEFAULT 'MONTH', MODIFY spendPeriod varchar(16) NOT NULL DEFAULT 'MONTH'");
  }
}
