import { MigrationInterface, QueryRunner } from 'typeorm';

export class GithubAppIntegration1796900000000 implements MigrationInterface {
  name = 'GithubAppIntegration1796900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."integration_connections_status_enum" ADD VALUE IF NOT EXISTS 'pending_setup'`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_connections" ADD "external_account_id" character varying(255)`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_integration_connections_provider_account" ON "integration_connections" ("provider", "external_account_id") `
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_integration_connections_provider_account"`);
    await queryRunner.query(
      `ALTER TABLE "integration_connections" DROP COLUMN "external_account_id"`
    );
    await queryRunner.query(
      `DELETE FROM "integration_connections" WHERE "status" = 'pending_setup'`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_connections" ALTER COLUMN "status" DROP DEFAULT`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."integration_connections_status_enum" RENAME TO "integration_connections_status_enum_old"`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."integration_connections_status_enum" AS ENUM('active', 'needs_reauth', 'suspended')`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_connections" ALTER COLUMN "status" TYPE "public"."integration_connections_status_enum" USING "status"::text::"public"."integration_connections_status_enum"`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_connections" ALTER COLUMN "status" SET DEFAULT 'active'`
    );
    await queryRunner.query(`DROP TYPE "public"."integration_connections_status_enum_old"`);
  }
}
