import { MigrationInterface, QueryRunner } from 'typeorm';

export class SmsWarningDefault1798510000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE subscription_plan ALTER COLUMN sms_warning_threshold SET DEFAULT 20');
    await queryRunner.query('UPDATE subscription_plan SET sms_warning_threshold = 20 WHERE sms_warning_threshold = 50');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE subscription_plan ALTER COLUMN sms_warning_threshold SET DEFAULT 50');
  }
}
