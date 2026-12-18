import { MigrationInterface, QueryRunner } from 'typeorm';

export class TemplateDemoUrl1797379200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE `templates` ADD `demo_template_url` varchar(2048) NULL',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE `templates` DROP COLUMN `demo_template_url`',
    );
  }
}
