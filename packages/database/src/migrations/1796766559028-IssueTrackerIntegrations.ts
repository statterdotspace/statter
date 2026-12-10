import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Issue tracker integrations: connections, targets, incident ↔ issue links,
 * the delivery outbox, rule → target routing and three new timeline events.
 *
 * Generated, then trimmed by hand: the generator also emitted unrelated
 * constraint/index renames and broken array defaults on other tables.
 */
export class IssueTrackerIntegrations1796766559028 implements MigrationInterface {
  name = 'IssueTrackerIntegrations1796766559028';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."integration_connections_provider_enum" AS ENUM('github', 'gitlab', 'jira', 'youtrack', 'linear')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."integration_connections_status_enum" AS ENUM('active', 'needs_reauth', 'suspended')`
    );
    await queryRunner.query(
      `CREATE TABLE "integration_connections" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "provider" "public"."integration_connections_provider_enum" NOT NULL, "name" character varying(255) NOT NULL, "status" "public"."integration_connections_status_enum" NOT NULL DEFAULT 'active', "base_url" character varying(512), "external_account_name" character varying(255), "credentials" text NOT NULL, "webhook_secret" text NOT NULL, "settings" jsonb NOT NULL DEFAULT '{}', "last_error" character varying(1000), "last_error_at" TIMESTAMP WITH TIME ZONE, "created_by_id" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b1ec518bfa5fa7404045412de2e" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4a8565176073ee337928a90cfa" ON "integration_connections" ("workspace_id", "provider") `
    );

    await queryRunner.query(
      `CREATE TABLE "integration_targets" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "connection_id" uuid NOT NULL, "name" character varying(255) NOT NULL, "container_id" character varying(255) NOT NULL, "container_name" character varying(255), "config" jsonb NOT NULL, "enabled" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_83c4604a5ae21d1c1c3efbc4bc1" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c87c2d8327daccc7bf76c4f20b" ON "integration_targets" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_af15fdef5fab7a4a9ccf7a49f5" ON "integration_targets" ("connection_id") `
    );

    await queryRunner.query(
      `CREATE TYPE "public"."incident_external_issues_provider_enum" AS ENUM('github', 'gitlab', 'jira', 'youtrack', 'linear')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."incident_external_issues_origin_enum" AS ENUM('auto', 'manual')`
    );
    await queryRunner.query(
      `CREATE TABLE "incident_external_issues" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "incident_id" uuid NOT NULL, "connection_id" uuid, "target_id" uuid, "provider" "public"."incident_external_issues_provider_enum" NOT NULL, "external_id" character varying(255) NOT NULL, "external_key" character varying(255) NOT NULL, "external_url" character varying(1024) NOT NULL, "external_state" character varying(64), "external_assignee" character varying(255), "origin" "public"."incident_external_issues_origin_enum" NOT NULL, "created_by_id" uuid, "last_synced_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_84f10c00242aa9289b1bf9b6a16" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_070ad747aaa7b7282c957ee622" ON "incident_external_issues" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_68d9b6405b3f3f7f739e459eb0" ON "incident_external_issues" ("incident_id") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_450fba87beed93822cb48432a3" ON "incident_external_issues" ("provider", "connection_id", "external_id") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_57e96bc06227142298c072f436" ON "incident_external_issues" ("incident_id", "target_id") WHERE "target_id" IS NOT NULL`
    );

    await queryRunner.query(
      `CREATE TYPE "public"."integration_deliveries_kind_enum" AS ENUM('create_issue', 'add_comment', 'resolve_issue')`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."integration_deliveries_status_enum" AS ENUM('pending', 'in_flight', 'succeeded', 'dead')`
    );
    await queryRunner.query(
      `CREATE TABLE "integration_deliveries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "connection_id" uuid NOT NULL, "target_id" uuid, "incident_id" uuid NOT NULL, "kind" "public"."integration_deliveries_kind_enum" NOT NULL, "status" "public"."integration_deliveries_status_enum" NOT NULL DEFAULT 'pending', "dedupe_key" character varying(255) NOT NULL, "payload" jsonb NOT NULL, "attempts" integer NOT NULL DEFAULT '0', "max_attempts" integer NOT NULL DEFAULT '7', "next_attempt_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "locked_until" TIMESTAMP WITH TIME ZONE, "last_error" character varying(1000), "last_status_code" integer, "external_ref" character varying(255), "completed_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d8ccb7a6e471cdb4ec5a3972ed6" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_30490418b4537602d1a351580b" ON "integration_deliveries" ("connection_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3fc909994e443f8f7378219789" ON "integration_deliveries" ("incident_id") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_fe69cb009bf66570558026a3fb" ON "integration_deliveries" ("dedupe_key") `
    );
    await queryRunner.query(
      `CREATE INDEX "idx_integration_deliveries_workspace_created_at" ON "integration_deliveries" ("workspace_id", "created_at") `
    );
    await queryRunner.query(
      `CREATE INDEX "idx_integration_deliveries_due" ON "integration_deliveries" ("next_attempt_at") WHERE "status" IN ('pending', 'in_flight')`
    );

    await queryRunner.query(
      `ALTER TABLE "notification_rules" ADD "integration_target_ids" uuid array NOT NULL DEFAULT '{}'`
    );

    await queryRunner.query(
      `ALTER TYPE "public"."incident_events_type_enum" ADD VALUE IF NOT EXISTS 'external_issue_linked'`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."incident_events_type_enum" ADD VALUE IF NOT EXISTS 'external_issue_updated'`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."incident_events_type_enum" ADD VALUE IF NOT EXISTS 'external_issue_failed'`
    );

    await queryRunner.query(
      `ALTER TABLE "integration_connections" ADD CONSTRAINT "FK_223641704f943c9ea7924ef8469" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_connections" ADD CONSTRAINT "FK_822cb0ee3181c1a222a27330dec" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_targets" ADD CONSTRAINT "FK_c87c2d8327daccc7bf76c4f20b2" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_targets" ADD CONSTRAINT "FK_af15fdef5fab7a4a9ccf7a49f57" FOREIGN KEY ("connection_id") REFERENCES "integration_connections"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_external_issues" ADD CONSTRAINT "FK_68d9b6405b3f3f7f739e459eb03" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_external_issues" ADD CONSTRAINT "FK_068911041479998102063003b71" FOREIGN KEY ("connection_id") REFERENCES "integration_connections"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_external_issues" ADD CONSTRAINT "FK_2a6f86a6648d569e762a72d1ce1" FOREIGN KEY ("target_id") REFERENCES "integration_targets"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_external_issues" ADD CONSTRAINT "FK_e6c326f57b62db2e9541d4c1649" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_deliveries" ADD CONSTRAINT "FK_30490418b4537602d1a351580bc" FOREIGN KEY ("connection_id") REFERENCES "integration_connections"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_deliveries" ADD CONSTRAINT "FK_060f49a451f4c85e4eacbd32b32" FOREIGN KEY ("target_id") REFERENCES "integration_targets"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_deliveries" ADD CONSTRAINT "FK_3fc909994e443f8f73782197896" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "integration_deliveries" DROP CONSTRAINT "FK_3fc909994e443f8f73782197896"`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_deliveries" DROP CONSTRAINT "FK_060f49a451f4c85e4eacbd32b32"`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_deliveries" DROP CONSTRAINT "FK_30490418b4537602d1a351580bc"`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_external_issues" DROP CONSTRAINT "FK_e6c326f57b62db2e9541d4c1649"`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_external_issues" DROP CONSTRAINT "FK_2a6f86a6648d569e762a72d1ce1"`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_external_issues" DROP CONSTRAINT "FK_068911041479998102063003b71"`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_external_issues" DROP CONSTRAINT "FK_68d9b6405b3f3f7f739e459eb03"`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_targets" DROP CONSTRAINT "FK_af15fdef5fab7a4a9ccf7a49f57"`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_targets" DROP CONSTRAINT "FK_c87c2d8327daccc7bf76c4f20b2"`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_connections" DROP CONSTRAINT "FK_822cb0ee3181c1a222a27330dec"`
    );
    await queryRunner.query(
      `ALTER TABLE "integration_connections" DROP CONSTRAINT "FK_223641704f943c9ea7924ef8469"`
    );

    // Timeline rows of the new types have nowhere to go once the values are gone.
    await queryRunner.query(
      `DELETE FROM "incident_events" WHERE "type" IN ('external_issue_linked', 'external_issue_updated', 'external_issue_failed')`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."incident_events_type_enum" RENAME TO "incident_events_type_enum_old"`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."incident_events_type_enum" AS ENUM('detected', 'notified', 'escalated', 'acknowledged', 'assigned', 'commented', 'noted', 'severity_changed', 'resolved')`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_events" ALTER COLUMN "type" TYPE "public"."incident_events_type_enum" USING "type"::text::"public"."incident_events_type_enum"`
    );
    await queryRunner.query(`DROP TYPE "public"."incident_events_type_enum_old"`);

    await queryRunner.query(
      `ALTER TABLE "notification_rules" DROP COLUMN "integration_target_ids"`
    );

    await queryRunner.query(`DROP INDEX "public"."idx_integration_deliveries_due"`);
    await queryRunner.query(
      `DROP INDEX "public"."idx_integration_deliveries_workspace_created_at"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_fe69cb009bf66570558026a3fb"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_3fc909994e443f8f7378219789"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_30490418b4537602d1a351580b"`);
    await queryRunner.query(`DROP TABLE "integration_deliveries"`);
    await queryRunner.query(`DROP TYPE "public"."integration_deliveries_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."integration_deliveries_kind_enum"`);

    await queryRunner.query(`DROP INDEX "public"."IDX_57e96bc06227142298c072f436"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_450fba87beed93822cb48432a3"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_68d9b6405b3f3f7f739e459eb0"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_070ad747aaa7b7282c957ee622"`);
    await queryRunner.query(`DROP TABLE "incident_external_issues"`);
    await queryRunner.query(`DROP TYPE "public"."incident_external_issues_origin_enum"`);
    await queryRunner.query(`DROP TYPE "public"."incident_external_issues_provider_enum"`);

    await queryRunner.query(`DROP INDEX "public"."IDX_af15fdef5fab7a4a9ccf7a49f5"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c87c2d8327daccc7bf76c4f20b"`);
    await queryRunner.query(`DROP TABLE "integration_targets"`);

    await queryRunner.query(`DROP INDEX "public"."IDX_4a8565176073ee337928a90cfa"`);
    await queryRunner.query(`DROP TABLE "integration_connections"`);
    await queryRunner.query(`DROP TYPE "public"."integration_connections_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."integration_connections_provider_enum"`);
  }
}
