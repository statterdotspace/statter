import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Three feature areas land together because they share one vocabulary:
 *
 *  - Response Time: per-phase timings (DNS/TCP/TLS/TTFB/transfer) on every
 *    check, plus a latency budget on the monitor.
 *  - Incident Alerts: severity, trigger and ownership on incidents, a timeline
 *    table, routing rules, escalation ladders and on-call rotations.
 *  - SSL Monitoring: one full TLS inspection per monitor.
 *
 * `notifications` loses its (workspace, channel) uniqueness: a workspace may
 * now hold several destinations per channel, which is what routing rules aim
 * at individually.
 */
export class ResponseTimeAlertingAndSsl1787519687912 implements MigrationInterface {
  name = 'ResponseTimeAlertingAndSsl1787519687912';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "UQ_0d80758e077ec6a5cd2bd6d4529"`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."incident_events_type_enum" AS ENUM('detected', 'notified', 'escalated', 'acknowledged', 'assigned', 'commented', 'severity_changed', 'resolved')`
    );
    await queryRunner.query(
      `CREATE TABLE "incident_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "incident_id" uuid NOT NULL, "type" "public"."incident_events_type_enum" NOT NULL, "actor_id" uuid, "message" text, "metadata" jsonb, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1230e0a50df3503eed115634297" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_390f216bd2d62482f4a2602b5e" ON "incident_events" ("incident_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3b4389a6e18d2c3e91f3910014" ON "incident_events" ("incident_id", "created_at") `
    );
    await queryRunner.query(
      `CREATE TABLE "notification_rules" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "name" character varying(255) NOT NULL, "enabled" boolean NOT NULL DEFAULT true, "order" integer NOT NULL DEFAULT '0', "conditions" jsonb NOT NULL DEFAULT '{}'::jsonb, "notification_ids" uuid array NOT NULL DEFAULT '{}', "escalation_policy_id" uuid, "continue_evaluating" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_eb87ba4f7f01eabf003fcf4e65c" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ffdcd1ddfa92405fef694f76d0" ON "notification_rules" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d3bc01567ee975e8a401921a3f" ON "notification_rules" ("workspace_id", "order") `
    );
    await queryRunner.query(
      `CREATE TABLE "escalation_policies" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "name" character varying(255) NOT NULL, "description" text, "is_default" boolean NOT NULL DEFAULT false, "tiers" jsonb NOT NULL DEFAULT '[]'::jsonb, "repeat_times" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_aea3f30839009e0efd350e4cbc7" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5bc3d2cbe2bbbf8da293a94e9e" ON "escalation_policies" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_91c1dab5444719ab43ee6d9a1b" ON "escalation_policies" ("workspace_id", "is_default") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."on_call_schedules_kind_enum" AS ENUM('daily', 'weekly', 'follow_the_sun')`
    );
    await queryRunner.query(
      `CREATE TABLE "on_call_schedules" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspace_id" uuid NOT NULL, "name" character varying(255) NOT NULL, "kind" "public"."on_call_schedules_kind_enum" NOT NULL DEFAULT 'weekly', "timezone" character varying(64) NOT NULL DEFAULT 'UTC', "handoff_time" character varying(5) NOT NULL DEFAULT '09:00', "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL, "participants" jsonb NOT NULL DEFAULT '[]'::jsonb, "overrides" jsonb NOT NULL DEFAULT '[]'::jsonb, "enabled" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f2663f03cebf97b7008d2d8e6f4" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d81555bfb494c60f5011cf93f7" ON "on_call_schedules" ("workspace_id") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ssl_snapshots_grade_enum" AS ENUM('A+', 'A', 'B', 'C', 'D', 'F')`
    );
    await queryRunner.query(
      `CREATE TABLE "ssl_snapshots" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "monitor_id" uuid NOT NULL, "host" character varying(255) NOT NULL, "port" integer NOT NULL DEFAULT '443', "expires_at" TIMESTAMP WITH TIME ZONE, "days_remaining" integer, "subject" character varying(512), "issuer" character varying(512), "fingerprint256" character varying(128), "sans" text array NOT NULL DEFAULT '{}', "chain" jsonb NOT NULL DEFAULT '[]'::jsonb, "protocol" character varying(32), "cipher_name" character varying(128), "cipher_bits" integer, "forward_secrecy" boolean NOT NULL DEFAULT false, "hsts" boolean NOT NULL DEFAULT false, "hsts_max_age_seconds" integer, "ocsp_stapled" boolean NOT NULL DEFAULT false, "self_signed" boolean NOT NULL DEFAULT false, "hostname_match" boolean NOT NULL DEFAULT true, "grade" "public"."ssl_snapshots_grade_enum", "grade_score" integer, "grade_notes" text array NOT NULL DEFAULT '{}', "last_warned_threshold_days" integer, "checked_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "REL_ff61fbf6488f44d3e5405ef19a" UNIQUE ("monitor_id"), CONSTRAINT "PK_02571eb3c63687edbbb6fa6a38f" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7246935c0b52cd21dbe9b53be5" ON "ssl_snapshots" ("expires_at") `
    );
    await queryRunner.query(`ALTER TABLE "users" ADD "quiet_hours" jsonb`);
    await queryRunner.query(
      `CREATE TYPE "public"."monitors_environment_enum" AS ENUM('production', 'staging', 'development')`
    );
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD "environment" "public"."monitors_environment_enum" NOT NULL DEFAULT 'production'`
    );
    await queryRunner.query(`ALTER TABLE "monitors" ADD "tags" text array NOT NULL DEFAULT '{}'`);
    await queryRunner.query(`ALTER TABLE "monitors" ADD "latency_budget" jsonb`);
    await queryRunner.query(
      `ALTER TABLE "monitors" ADD "consecutive_latency_breaches" integer NOT NULL DEFAULT '0'`
    );
    await queryRunner.query(`ALTER TABLE "checks" ADD "dns_ms" integer`);
    await queryRunner.query(`ALTER TABLE "checks" ADD "tcp_ms" integer`);
    await queryRunner.query(`ALTER TABLE "checks" ADD "tls_ms" integer`);
    await queryRunner.query(`ALTER TABLE "checks" ADD "ttfb_ms" integer`);
    await queryRunner.query(`ALTER TABLE "checks" ADD "transfer_ms" integer`);
    await queryRunner.query(`ALTER TABLE "notifications" ADD "name" character varying(255)`);
    await queryRunner.query(`ALTER TABLE "notifications" ADD "quiet_hours" jsonb`);
    await queryRunner.query(
      `CREATE TYPE "public"."incidents_trigger_enum" AS ENUM('availability', 'latency', 'ssl')`
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD "trigger" "public"."incidents_trigger_enum" NOT NULL DEFAULT 'availability'`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."incidents_severity_enum" AS ENUM('sev1', 'sev2', 'sev3')`
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD "severity" "public"."incidents_severity_enum" NOT NULL DEFAULT 'sev2'`
    );
    await queryRunner.query(`ALTER TABLE "incidents" ADD "summary" text`);
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD "acknowledged_at" TIMESTAMP WITH TIME ZONE`
    );
    await queryRunner.query(`ALTER TABLE "incidents" ADD "acknowledged_by_id" uuid`);
    await queryRunner.query(`ALTER TABLE "incidents" ADD "assignee_id" uuid`);
    await queryRunner.query(`ALTER TABLE "incidents" ADD "escalation_policy_id" uuid`);
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD "escalation_tier" integer NOT NULL DEFAULT '0'`
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD "escalation_next_at" TIMESTAMP WITH TIME ZONE`
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum" RENAME TO "notifications_channel_enum_old"`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_channel_enum" AS ENUM('email', 'telegram', 'slack', 'discord', 'teams', 'webhook', 'sms', 'pagerduty', 'opsgenie')`
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ALTER COLUMN "channel" TYPE "public"."notifications_channel_enum" USING "channel"::"text"::"public"."notifications_channel_enum"`
    );
    await queryRunner.query(`DROP TYPE "public"."notifications_channel_enum_old"`);
    await queryRunner.query(
      `CREATE INDEX "IDX_a37873a481df00e13a3af095b6" ON "monitors" ("environment") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0d80758e077ec6a5cd2bd6d452" ON "notifications" ("workspace_id", "channel") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ec3823825f8b286b2e1da93496" ON "incidents" ("severity") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_59a8e11b48f69ca53cb031bab3" ON "incidents" ("escalation_next_at") `
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD CONSTRAINT "FK_f3214e74446c0f1b16b7e1e0d47" FOREIGN KEY ("acknowledged_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD CONSTRAINT "FK_f5b7bac47f440e29157ddf91ffd" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_events" ADD CONSTRAINT "FK_390f216bd2d62482f4a2602b5e8" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_events" ADD CONSTRAINT "FK_e815eb83f302818870c40320e7b" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "notification_rules" ADD CONSTRAINT "FK_ffdcd1ddfa92405fef694f76d01" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "escalation_policies" ADD CONSTRAINT "FK_5bc3d2cbe2bbbf8da293a94e9e2" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "on_call_schedules" ADD CONSTRAINT "FK_d81555bfb494c60f5011cf93f71" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "ssl_snapshots" ADD CONSTRAINT "FK_ff61fbf6488f44d3e5405ef19ae" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ssl_snapshots" DROP CONSTRAINT "FK_ff61fbf6488f44d3e5405ef19ae"`
    );
    await queryRunner.query(
      `ALTER TABLE "on_call_schedules" DROP CONSTRAINT "FK_d81555bfb494c60f5011cf93f71"`
    );
    await queryRunner.query(
      `ALTER TABLE "escalation_policies" DROP CONSTRAINT "FK_5bc3d2cbe2bbbf8da293a94e9e2"`
    );
    await queryRunner.query(
      `ALTER TABLE "notification_rules" DROP CONSTRAINT "FK_ffdcd1ddfa92405fef694f76d01"`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_events" DROP CONSTRAINT "FK_e815eb83f302818870c40320e7b"`
    );
    await queryRunner.query(
      `ALTER TABLE "incident_events" DROP CONSTRAINT "FK_390f216bd2d62482f4a2602b5e8"`
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" DROP CONSTRAINT "FK_f5b7bac47f440e29157ddf91ffd"`
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" DROP CONSTRAINT "FK_f3214e74446c0f1b16b7e1e0d47"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_59a8e11b48f69ca53cb031bab3"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_ec3823825f8b286b2e1da93496"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_0d80758e077ec6a5cd2bd6d452"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a37873a481df00e13a3af095b6"`);
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_channel_enum_old" AS ENUM('email', 'telegram', 'slack')`
    );
    // Rows on the channels this migration introduced cannot be cast back
    // into the narrower enum, so they go before the type change.
    await queryRunner.query(
      `DELETE FROM "notifications" WHERE "channel"::text IN ('discord', 'teams', 'webhook', 'sms', 'pagerduty', 'opsgenie')`
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ALTER COLUMN "channel" TYPE "public"."notifications_channel_enum_old" USING "channel"::"text"::"public"."notifications_channel_enum_old"`
    );
    await queryRunner.query(`DROP TYPE "public"."notifications_channel_enum"`);
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_channel_enum_old" RENAME TO "notifications_channel_enum"`
    );
    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "escalation_next_at"`);
    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "escalation_tier"`);
    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "escalation_policy_id"`);
    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "assignee_id"`);
    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "acknowledged_by_id"`);
    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "acknowledged_at"`);
    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "summary"`);
    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "severity"`);
    await queryRunner.query(`DROP TYPE "public"."incidents_severity_enum"`);
    await queryRunner.query(`ALTER TABLE "incidents" DROP COLUMN "trigger"`);
    await queryRunner.query(`DROP TYPE "public"."incidents_trigger_enum"`);
    await queryRunner.query(`ALTER TABLE "notifications" DROP COLUMN "quiet_hours"`);
    await queryRunner.query(`ALTER TABLE "notifications" DROP COLUMN "name"`);
    await queryRunner.query(`ALTER TABLE "checks" DROP COLUMN "transfer_ms"`);
    await queryRunner.query(`ALTER TABLE "checks" DROP COLUMN "ttfb_ms"`);
    await queryRunner.query(`ALTER TABLE "checks" DROP COLUMN "tls_ms"`);
    await queryRunner.query(`ALTER TABLE "checks" DROP COLUMN "tcp_ms"`);
    await queryRunner.query(`ALTER TABLE "checks" DROP COLUMN "dns_ms"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "consecutive_latency_breaches"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "latency_budget"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "tags"`);
    await queryRunner.query(`ALTER TABLE "monitors" DROP COLUMN "environment"`);
    await queryRunner.query(`DROP TYPE "public"."monitors_environment_enum"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "quiet_hours"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7246935c0b52cd21dbe9b53be5"`);
    await queryRunner.query(`DROP TABLE "ssl_snapshots"`);
    await queryRunner.query(`DROP TYPE "public"."ssl_snapshots_grade_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d81555bfb494c60f5011cf93f7"`);
    await queryRunner.query(`DROP TABLE "on_call_schedules"`);
    await queryRunner.query(`DROP TYPE "public"."on_call_schedules_kind_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_91c1dab5444719ab43ee6d9a1b"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_5bc3d2cbe2bbbf8da293a94e9e"`);
    await queryRunner.query(`DROP TABLE "escalation_policies"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d3bc01567ee975e8a401921a3f"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_ffdcd1ddfa92405fef694f76d0"`);
    await queryRunner.query(`DROP TABLE "notification_rules"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_3b4389a6e18d2c3e91f3910014"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_390f216bd2d62482f4a2602b5e"`);
    await queryRunner.query(`DROP TABLE "incident_events"`);
    await queryRunner.query(`DROP TYPE "public"."incident_events_type_enum"`);
    // Restoring uniqueness needs the extra destinations gone first, or the
    // constraint cannot be created. The newest per (workspace, channel)
    // survives — the same one the pre-migration code would have used.
    await queryRunner.query(
      `DELETE FROM "notifications" a USING "notifications" b WHERE a."workspace_id" = b."workspace_id" AND a."channel" = b."channel" AND a."created_at" < b."created_at"`
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "UQ_0d80758e077ec6a5cd2bd6d4529" UNIQUE ("channel", "workspace_id")`
    );
  }
}
