import { MigrationInterface, QueryRunner } from 'typeorm';

export class HeartbeatMonitors1794300000000 implements MigrationInterface {
  name = 'HeartbeatMonitors1794300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // The new value is not referenced in this migration, so adding it inside
    // the migration transaction is safe (same pattern as AddNoteIncidentEvent).
    await queryRunner.query(
      `ALTER TYPE "public"."monitors_type_enum" ADD VALUE IF NOT EXISTS 'heartbeat'`
    );

    await queryRunner.query(`ALTER TABLE "monitors" ADD "ping_token" character varying`);
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD "last_ping_at" TIMESTAMP WITH TIME ZONE`
    );
    // Partial unique index: only heartbeat monitors carry a token, so NULLs
    // (every pull-based monitor) are excluded from the uniqueness constraint.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_monitors_ping_token" ON "monitors" ("ping_token") WHERE "ping_token" IS NOT NULL`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_monitors_ping_token"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "last_ping_at"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "ping_token"`);
    // Postgres cannot drop a single enum value; rebuild the type without it.
    await queryRunner.query(
      `ALTER TYPE "public"."monitors_type_enum" RENAME TO "monitors_type_enum_old"`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."monitors_type_enum" AS ENUM('http', 'https', 'tcp', 'ping', 'dns', 'ssl')`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ALTER COLUMN "type" TYPE "public"."monitors_type_enum" USING "type"::text::"public"."monitors_type_enum"`
    );
    await queryRunner.query(`DROP TYPE "public"."monitors_type_enum_old"`);
  }
}
