import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMaintenanceWindowRecurrence1785283200000 implements MigrationInterface {
  name = 'AddMaintenanceWindowRecurrence1785283200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD COLUMN IF NOT EXISTS "recurrence" varchar NOT NULL DEFAULT 'once'`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD COLUMN IF NOT EXISTS "recurrence_interval" int NOT NULL DEFAULT 1`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD COLUMN IF NOT EXISTS "recurrence_weekdays" int[]`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD COLUMN IF NOT EXISTS "recurrence_month_day" int`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD COLUMN IF NOT EXISTS "start_time" varchar(5)`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD COLUMN IF NOT EXISTS "end_time" varchar(5)`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ADD COLUMN IF NOT EXISTS "timezone" varchar`
    );
    // Recurring windows may repeat indefinitely, so "ends_at" becomes optional.
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ALTER COLUMN "ends_at" DROP NOT NULL`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Backfill so the NOT NULL restore cannot fail on indefinite recurring rows.
    await queryRunner.query(
      `UPDATE "maintenance_windows" SET "ends_at" = "starts_at" WHERE "ends_at" IS NULL`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" ALTER COLUMN "ends_at" SET NOT NULL`
    );
    await queryRunner.query(`ALTER TABLE "maintenance_windows" DROP COLUMN IF EXISTS "timezone"`);
    await queryRunner.query(`ALTER TABLE "maintenance_windows" DROP COLUMN IF EXISTS "end_time"`);
    await queryRunner.query(`ALTER TABLE "maintenance_windows" DROP COLUMN IF EXISTS "start_time"`);
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" DROP COLUMN IF EXISTS "recurrence_month_day"`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" DROP COLUMN IF EXISTS "recurrence_weekdays"`
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_windows" DROP COLUMN IF EXISTS "recurrence_interval"`
    );
    await queryRunner.query(`ALTER TABLE "maintenance_windows" DROP COLUMN IF EXISTS "recurrence"`);
  }
}
