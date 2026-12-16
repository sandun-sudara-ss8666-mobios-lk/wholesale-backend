import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddShopDisplayCurrency1794470400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // A development database may already have this column from schema synchronization.
    const columnExists = await queryRunner.hasColumn('shops', 'display_currency');
    if (columnExists) {
      return;
    }

    // Existing shops receive LKR. This is a display label and does not convert prices.
    await queryRunner.addColumn(
      'shops',
      new TableColumn({
        name: 'display_currency',
        type: 'varchar',
        length: '3',
        isNullable: false,
        default: "'LKR'",
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('shops', 'display_currency');
  }
}
