import { MigrationInterface, QueryRunner } from 'typeorm';

export class DatabaseMonitors1796600000000 implements MigrationInterface {
  name = 'DatabaseMonitors1796600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const value of ['postgres', 'mysql', 'mongodb', 'redis']) {
      await queryRunner.query(
        `ALTER TYPE "public"."monitors_type_enum" ADD VALUE IF NOT EXISTS '${value}'`
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "monitors" WHERE "type"::text IN ('postgres', 'mysql', 'mongodb', 'redis')`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."monitors_type_enum" RENAME TO "monitors_type_enum_old"`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."monitors_type_enum" AS ENUM('http', 'https', 'tcp', 'ping', 'dns', 'ssl', 'heartbeat')`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ALTER COLUMN "type" TYPE "public"."monitors_type_enum" USING "type"::text::"public"."monitors_type_enum"`
    );
    await queryRunner.query(`DROP TYPE "public"."monitors_type_enum_old"`);
  }
}
