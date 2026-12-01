import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddShopCertificates1795046400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('shops', 'certificate_status'))) {
      await queryRunner.addColumn(
        'shops',
        new TableColumn({
          name: 'certificate_status',
          type: 'varchar',
          length: '20',
          isNullable: true,
        }),
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn('shops', 'certificate_status')) {
      await queryRunner.dropColumn('shops', 'certificate_status');
    }
  }
}
