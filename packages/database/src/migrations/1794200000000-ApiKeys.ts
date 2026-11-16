import { MigrationInterface, QueryRunner } from 'typeorm';

export class ApiKeys1794200000000 implements MigrationInterface {
  name = 'ApiKeys1794200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "api_keys" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "created_by_id" uuid, "name" character varying(255) NOT NULL, "prefix" character varying(32) NOT NULL, "token_hash" character varying(64) NOT NULL, "last4" character varying(4) NOT NULL, "scopes" text array NOT NULL DEFAULT '{}', "last_used_at" TIMESTAMP WITH TIME ZONE, "expires_at" TIMESTAMP WITH TIME ZONE, "revoked_at" TIMESTAMP WITH TIME ZONE, "revoked_by_id" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_api_keys_id" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_api_keys_workspace_id" ON "api_keys" ("workspace_id") `
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_api_keys_prefix" ON "api_keys" ("prefix") `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_api_keys_token_hash" ON "api_keys" ("token_hash") `
    );
    await queryRunner.query(
      `ALTER TABLE "api_keys" ADD CONSTRAINT "FK_api_keys_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "api_keys" ADD CONSTRAINT "FK_api_keys_created_by_id" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "api_keys" DROP CONSTRAINT "FK_api_keys_created_by_id"`);
    await queryRunner.query(`ALTER TABLE "api_keys" DROP CONSTRAINT "FK_api_keys_workspace_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_api_keys_token_hash"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_api_keys_prefix"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_api_keys_workspace_id"`);
    await queryRunner.query(`DROP TABLE "api_keys"`);
  }
}
