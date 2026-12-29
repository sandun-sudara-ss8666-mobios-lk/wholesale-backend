import { MigrationInterface, QueryRunner } from 'typeorm';

export class SmsCredits1798500000000 implements MigrationInterface {
  name = 'SmsCredits1798500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    const has = async (table: string, column: string) => {
      const rows = await queryRunner.query(`SHOW COLUMNS FROM \`${table}\` LIKE '${column}'`);
      return rows.length > 0;
    };
    if (!(await has('subscription_plan', 'sms_notifications_enabled'))) await queryRunner.query('ALTER TABLE subscription_plan ADD sms_notifications_enabled TINYINT(1) NOT NULL DEFAULT 0');
    if (!(await has('subscription_plan', 'sms_included_credits'))) await queryRunner.query('ALTER TABLE subscription_plan ADD sms_included_credits INT NOT NULL DEFAULT 0');
    if (!(await has('subscription_plan', 'sms_price_cents'))) await queryRunner.query('ALTER TABLE subscription_plan ADD sms_price_cents INT NULL');
    if (!(await has('subscription_plan', 'sms_warning_threshold'))) await queryRunner.query('ALTER TABLE subscription_plan ADD sms_warning_threshold INT NOT NULL DEFAULT 50');
    if (!(await has('subscription_plan', 'sms_bundle_topups_enabled'))) await queryRunner.query('ALTER TABLE subscription_plan ADD sms_bundle_topups_enabled TINYINT(1) NOT NULL DEFAULT 0');
    if (!(await has('bundle_package', 'sms_credit_count'))) await queryRunner.query('ALTER TABLE bundle_package ADD sms_credit_count INT NOT NULL DEFAULT 0');
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS sms_credit_allocation (
      id INT AUTO_INCREMENT PRIMARY KEY, vendorId INT NOT NULL, source ENUM('SUBSCRIPTION','BUNDLE','ADMIN','REFUND') NOT NULL,
      purchaseReference VARCHAR(120) NOT NULL, allocatedCredits INT UNSIGNED NOT NULL, remainingCredits INT UNSIGNED NOT NULL,
      allocatedAt DATETIME NOT NULL, expiresAt DATETIME NOT NULL, created_by INT NULL, created_by_role_type VARCHAR(255) NULL,
      created_datetime DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), modified_by_role_type VARCHAR(255) NULL,
      modified_by INT NULL, modified_datetime DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), version INT NOT NULL DEFAULT 1,
      INDEX idx_sms_allocation_vendor_expiry (vendorId, expiresAt), UNIQUE KEY uq_sms_allocation_reference (vendorId, purchaseReference)
    ) ENGINE=InnoDB`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS sms_credit_transaction (
      id INT AUTO_INCREMENT PRIMARY KEY, vendorId INT NOT NULL, allocationId INT NULL,
      type ENUM('ALLOCATION','DEDUCTION','REFUND','EXPIRATION','ADJUSTMENT') NOT NULL, credits INT NOT NULL,
      eventReference VARCHAR(120) NOT NULL, reason VARCHAR(255) NULL, created_by INT NULL, created_by_role_type VARCHAR(255) NULL,
      created_datetime DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), modified_by_role_type VARCHAR(255) NULL,
      modified_by INT NULL, modified_datetime DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), version INT NOT NULL DEFAULT 1,
      INDEX idx_sms_transaction_vendor_created (vendorId, created_datetime), UNIQUE KEY uq_sms_transaction_event (vendorId, eventReference)
    ) ENGINE=InnoDB`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS sms_credit_transaction');
    await queryRunner.query('DROP TABLE IF EXISTS sms_credit_allocation');
    for (const [table, column] of [['bundle_package', 'sms_credit_count'], ['subscription_plan', 'sms_bundle_topups_enabled'], ['subscription_plan', 'sms_warning_threshold'], ['subscription_plan', 'sms_price_cents'], ['subscription_plan', 'sms_included_credits'], ['subscription_plan', 'sms_notifications_enabled']]) {
      await queryRunner.query(`ALTER TABLE ${table} DROP COLUMN ${column}`).catch(() => undefined);
    }
  }
}
