import { MigrationInterface, QueryRunner } from 'typeorm';

const previousStatuses =
  "'PENDING','PACKAGING','OUT_OF_DELIVERY','RETURNED','FAILED_TO_DELIVER','CANCELED','DELIVERED','COMPLETED','CONFIRMED','PROCESSING','DISPATCHED'";
const updatedStatuses =
  "'PENDING','PACKAGING','OUT_OF_DELIVERY','RETURNED','FAILED_TO_DELIVER','CANCELED','DELIVERED','COMPLETED','CONFIRMED','PROCESSING','DISPATCHED','HAND_OVER','DELIVERY_NOT_COMPLETE'";

export class OrderHandoverStatuses1797292800000
  implements MigrationInterface
{
  async up(db: QueryRunner) {
    for (const table of ['orders', 'orders_product']) {
      await db.query(
        `ALTER TABLE ${table} MODIFY status ENUM(${updatedStatuses}) NOT NULL DEFAULT 'PENDING'`,
      );
    }
  }

  async down(db: QueryRunner) {
    const [counts] = await db.query(
      "SELECT (SELECT COUNT(*) FROM orders WHERE status IN ('HAND_OVER','DELIVERY_NOT_COMPLETE')) AS orders, (SELECT COUNT(*) FROM orders_product WHERE status IN ('HAND_OVER','DELIVERY_NOT_COMPLETE')) AS order_products",
    );
    if (Number(counts.orders) || Number(counts.order_products)) {
      throw new Error(
        'Cannot remove order statuses while orders use them. Reassign those orders before reverting.',
      );
    }

    for (const table of ['orders', 'orders_product']) {
      await db.query(
        `ALTER TABLE ${table} MODIFY status ENUM(${previousStatuses}) NOT NULL DEFAULT 'PENDING'`,
      );
    }
  }
}
