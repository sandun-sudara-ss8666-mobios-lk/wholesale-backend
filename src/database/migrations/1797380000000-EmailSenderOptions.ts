import { MigrationInterface, QueryRunner } from 'typeorm';

export class EmailSenderOptions1797380000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    if (!(await db.hasColumn('email_configs', 'from_name'))) {
      await db.query(
        "ALTER TABLE email_configs ADD COLUMN from_name varchar(255) NOT NULL DEFAULT 'BizBuddy'",
      );
    }
    if (!(await db.hasColumn('email_configs', 'secure'))) {
      await db.query(
        'ALTER TABLE email_configs ADD COLUMN secure tinyint(1) NOT NULL DEFAULT 0',
      );
    }
    await db.query(
      'UPDATE email_configs SET secure = 1 WHERE smtp_port = 465',
    );
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(
      'ALTER TABLE email_configs DROP COLUMN secure, DROP COLUMN from_name',
    );
  }
}
